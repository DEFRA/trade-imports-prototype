const { loadJourney } = require('../journey-engine/loader')
const { JOURNEY_ID, BASE_PATH } = require('./journey')
const {
  sessionCookieOptions,
  lastingCookieOptions,
  readCookie
} = require('./journey-cookies')
const {
  FALLBACK_IMPORT_TYPE,
  chooseImportType,
  dashboardPathOf
} = require('./import-type')

const SWITCH_COOKIE = 'entry-service-updates'
const READ_IDS_COOKIE = 'entry-hidden-service-updates'
const UPDATES_PER_PAGE = 10
const PAGE_ID = 'service-updates'

const allUpdates = () =>
  loadJourney(JOURNEY_ID).byId.get(PAGE_ID).content.text.updates

const isKnownUpdate = (id) => allUpdates().some((update) => update.id === id)

function readIdsOf(req) {
  return readCookie(req, READ_IDS_COOKIE).split(',').filter(isKnownUpdate)
}

const serviceUpdatesAreOn = (req) => readCookie(req, SWITCH_COOKIE) === 'on'

function applyServiceUpdates(req, res) {
  if (!serviceUpdatesAreOn(req)) {
    return
  }
  const readIds = readIdsOf(req)
  const unread = allUpdates().filter((update) => !readIds.includes(update.id))
  Object.assign(res.locals, {
    serviceUpdatesOn: true,
    serviceUpdate: unread[0] || null,
    moreServiceUpdatesCount: Math.max(unread.length - 1, 0),
    unreadServiceUpdates: unread,
    readServiceUpdates: allUpdates().filter((update) =>
      readIds.includes(update.id)
    )
  })
}

function writeReadIds(res, ids) {
  res.cookie(READ_IDS_COOKIE, ids.join(','), lastingCookieOptions)
}

function pageOf(updates, { requested, pageParam, otherParams, hash }) {
  const totalPages = Math.max(1, Math.ceil(updates.length / UPDATES_PER_PAGE))
  const page = Math.min(Math.max(1, Number(requested) || 1), totalPages)
  const start = (page - 1) * UPDATES_PER_PAGE
  const hrefOf = (number) => {
    const params = new URLSearchParams(otherParams)
    if (number > 1) {
      params.set(pageParam, String(number))
    }
    const query = params.toString()
    return `${BASE_PATH}/${PAGE_ID}${query ? `?${query}` : ''}${hash}`
  }
  return {
    updates: updates.slice(start, start + UPDATES_PER_PAGE),
    from: updates.length ? start + 1 : 0,
    to: Math.min(start + UPDATES_PER_PAGE, updates.length),
    total: updates.length,
    pagination:
      totalPages > 1
        ? {
            previous: page > 1 ? { href: hrefOf(page - 1) } : null,
            next: page < totalPages ? { href: hrefOf(page + 1) } : null,
            items: Array.from({ length: totalPages }, (unused, index) => ({
              number: index + 1,
              href: hrefOf(index + 1),
              current: index + 1 === page
            }))
          }
        : null
  }
}

const demoUpdatesSplit = () => ({
  unread: allUpdates().filter((update) => !update.startsRead),
  read: allUpdates().filter((update) => update.startsRead)
})

const shownUpdatesOf = (ctx) =>
  ctx.preview && !ctx.res.locals.serviceUpdatesOn
    ? demoUpdatesSplit()
    : {
        unread: ctx.res.locals.unreadServiceUpdates || [],
        read: ctx.res.locals.readServiceUpdates || []
      }

function serviceUpdatesModel(ctx, model) {
  const { req, res } = ctx
  const queryOf = (name) =>
    req.query[name] ? { [name]: String(req.query[name]) } : {}
  const shown = shownUpdatesOf(ctx)
  Object.assign(model, {
    unreadPage: pageOf(shown.unread, {
      requested: req.query.unreadPage,
      pageParam: 'unreadPage',
      otherParams: queryOf('readPage'),
      hash: '#unread'
    }),
    readPage: pageOf(shown.read, {
      requested: req.query.readPage,
      pageParam: 'readPage',
      otherParams: queryOf('unreadPage'),
      hash: '#read'
    }),
    unreadServiceUpdates: shown.unread,
    readServiceUpdates: shown.read,
    backLink: dashboardPathOf(res, PAGE_ID),
    backLinkText: ctx.page.content.text.backToDashboard
  })
}

function markRead(req, res, updateId) {
  const readIds = readIdsOf(req)
  const logged = { journeyId: JOURNEY_ID, pageId: PAGE_ID, updateId }
  if (!isKnownUpdate(updateId)) {
    console.warn('Unknown service update, nothing marked read', logged)
    return
  }
  if (readIds.includes(updateId)) {
    console.warn('Service update already read, nothing changed', logged)
    return
  }
  console.info('Service update marked read', logged)
  writeReadIds(res, [...readIds, updateId])
}

function markUnread(req, res, updateId) {
  const readIds = readIdsOf(req)
  const logged = { journeyId: JOURNEY_ID, pageId: PAGE_ID, updateId }
  if (!readIds.includes(updateId)) {
    console.warn('Service update not read, nothing marked unread', logged)
    return
  }
  console.info('Service update marked unread', logged)
  writeReadIds(
    res,
    readIds.filter((readId) => readId !== updateId)
  )
}

function switchOnWithDemoUpdates(req, res) {
  console.info('Service updates switched on', {
    journeyId: JOURNEY_ID,
    pageId: PAGE_ID
  })
  chooseImportType(res, FALLBACK_IMPORT_TYPE)
  res.cookie(SWITCH_COOKIE, 'on', sessionCookieOptions)
  writeReadIds(
    res,
    allUpdates()
      .filter((update) => update.startsRead)
      .map((update) => update.id)
  )
  res.redirect(`${BASE_PATH}/${FALLBACK_IMPORT_TYPE}`)
}

function switchOff(req, res) {
  if (!serviceUpdatesAreOn(req)) {
    return
  }
  console.info('Service updates switched off', {
    journeyId: JOURNEY_ID,
    pageId: 'start'
  })
  res.clearCookie(SWITCH_COOKIE, { path: BASE_PATH })
}

const idOf = (req) => String(req.body?.id ?? req.query?.id ?? '')

const serviceUpdatesPage = {
  get: serviceUpdatesModel,
  routes(router) {
    router.get(`${BASE_PATH}/service-updates-demo`, switchOnWithDemoUpdates)
    router.get(`${BASE_PATH}/hide-service-update`, (req, res) => {
      markRead(req, res, idOf(req))
      res.redirect(dashboardPathOf(res, PAGE_ID))
    })
    router.post(`${BASE_PATH}/mark-service-update-read`, (req, res) => {
      markRead(req, res, idOf(req))
      res.redirect(`${BASE_PATH}/${PAGE_ID}`)
    })
    router.post(`${BASE_PATH}/mark-service-update-unread`, (req, res) => {
      markUnread(req, res, idOf(req))
      res.redirect(`${BASE_PATH}/${PAGE_ID}#read`)
    })
    return {
      SERVICE_UPDATES_DEMO: `${BASE_PATH}/service-updates-demo`,
      HIDE_SERVICE_UPDATE: `${BASE_PATH}/hide-service-update`,
      MARK_SERVICE_UPDATE_READ: `${BASE_PATH}/mark-service-update-read`,
      MARK_SERVICE_UPDATE_UNREAD: `${BASE_PATH}/mark-service-update-unread`
    }
  }
}

const startPage = {
  get(ctx) {
    switchOff(ctx.req, ctx.res)
  }
}

module.exports = {
  serviceUpdatesPage,
  startPage,
  applyServiceUpdates
}
