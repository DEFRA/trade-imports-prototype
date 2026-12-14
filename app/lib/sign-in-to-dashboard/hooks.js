const heroku = require('../../routes/heroku')
const { convertVersion } = require('../heroku/converted-versions')
const { mockSignIn } = require('../mock-sign-in')
const { loadJourney } = require('../journey-engine/loader')

const JOURNEY_ID = 'sign-in-to-dashboard'
const BASE_PATH = '/entry'
const ONE_YEAR_MS = 365 * 24 * 60 * 60 * 1000
const CHOOSE_PAGES = [
  'choose',
  'choose-2',
  'choose-3',
  'choose-4',
  'choose-5',
  'choose-6'
]

const converted = convertVersion({
  journeyId: JOURNEY_ID,
  basePath: BASE_PATH,
  table: [
    { path: '/sign-in', page: 'sign-in-method' },
    {
      path: '/templates/create',
      page: 'create-template',
      methods: ['GET', 'POST']
    },
    {
      path: '/templates/discard',
      page: 'discard-template',
      methods: ['GET', 'POST']
    },
    {
      path: '/templates/:templateId/delete',
      page: 'delete-template',
      methods: ['GET', 'POST']
    },
    { path: '/templates/:templateId', page: 'view-template' }
  ]
})
const viaHeroku = converted.viaHeroku()

const cookieOptions = { path: BASE_PATH, sameSite: 'lax' }

function hideUpdates(res, ids) {
  res.cookie(heroku.ENTRY_HIDDEN_SERVICE_UPDATES_COOKIE, ids.join(','), {
    ...cookieOptions,
    maxAge: ONE_YEAR_MS
  })
}

function knownUpdate(id) {
  return heroku.ENTRY_SERVICE_UPDATES.some((update) => update.id === id)
}

function dashboardPath(res) {
  const fallbackType = 'live-animals'
  if (!res.locals.entryType) {
    console.warn(
      'No import type chosen, dashboard falls back to %s',
      fallbackType
    )
  }
  return `${BASE_PATH}/${res.locals.entryType || fallbackType}`
}

function chooseWording() {
  return loadJourney(JOURNEY_ID).byId.get('choose').content.text.types
}

function typeItemsOf(page) {
  const typeOrder = [
    'live-animals',
    'germinal-products',
    'high-risk-plants',
    'marine-fish'
  ]
  const wording = chooseWording()
  const own = page.content.text.types || wording
  return typeOrder.map((type) => {
    const pageType = own[type] ?? {}
    return {
      code: wording[type]?.code ?? type,
      text: pageType.text ?? heroku.ENTRY_TYPES[type].text,
      hint: pageType.hint,
      href: `${BASE_PATH}/go/${type}`
    }
  })
}

function chooseTypes(ctx, model) {
  const layoutOf = {
    choose: {
      typeLayout: 'cards',
      typeCardsStacked: true,
      typeCodeRightAligned: true
    },
    'choose-5': { typeLayout: 'cards' },
    'choose-6': { typeLayout: 'cards', typeCardsStacked: true }
  }
  Object.assign(
    model,
    heroku.getEntryChooseNoticeLocals(ctx.req, ctx.page.id),
    layoutOf[ctx.page.id],
    { typeItems: typeItemsOf(ctx.page) }
  )
}

const choosePage = {
  get: chooseTypes,
  routes(router) {
    router.get(`${BASE_PATH}/hide-next-sign-in-notice`, (req, res) => {
      const known = CHOOSE_PAGES.includes(req.query.from)
      if (!known) {
        console.warn(
          'Unknown choose page %s, returning to choose',
          req.query.from
        )
      }
      const from = known ? req.query.from : 'choose'
      res.cookie(heroku.ENTRY_HIDE_NOTICE_COOKIE, 'yes', {
        ...cookieOptions,
        maxAge: ONE_YEAR_MS
      })
      res.redirect(`${BASE_PATH}/${from}`)
    })
    router.get(`${BASE_PATH}/go/:type`, (req, res) => {
      const type = String(req.params.type || '')
      if (!heroku.ENTRY_TYPES[type]) {
        console.warn('Unknown import type %s, back to choose', type)
        res.redirect(`${BASE_PATH}/choose`)
        return
      }
      res.cookie(heroku.ENTRY_TYPE_COOKIE, type, cookieOptions)
      res.redirect(`${BASE_PATH}/${type}`)
    })
    return {
      HIDE_NEXT_SIGN_IN_NOTICE: `${BASE_PATH}/hide-next-sign-in-notice`,
      GO_TO_TYPE: `${BASE_PATH}/go/:type`
    }
  }
}

const placeholderPage = (type) => ({
  get(ctx, model) {
    model.placeholderTypeName = heroku.ENTRY_TYPES[type].text
  }
})

const serviceUpdatesPage = {
  get(ctx, model) {
    const { req, res } = ctx
    const unreadPageQuery = req.query.unreadPage
      ? { unreadPage: String(req.query.unreadPage) }
      : {}
    const readPageQuery = req.query.readPage
      ? { readPage: String(req.query.readPage) }
      : {}
    Object.assign(model, {
      unreadPage: heroku.paginateEntryServiceUpdates(
        res.locals.unreadServiceUpdates || [],
        req.query.unreadPage,
        'unreadPage',
        readPageQuery,
        '#unread'
      ),
      readPage: heroku.paginateEntryServiceUpdates(
        res.locals.readServiceUpdates || [],
        req.query.readPage,
        'readPage',
        unreadPageQuery,
        '#read'
      ),
      unreadServiceUpdates: res.locals.unreadServiceUpdates || [],
      readServiceUpdates: res.locals.readServiceUpdates || [],
      serviceNavActive: 'service-updates',
      backLink: dashboardPath(res)
    })
  },
  routes(router) {
    router.get(`${BASE_PATH}/service-updates-demo`, (req, res) => {
      res.cookie(heroku.ENTRY_TYPE_COOKIE, 'live-animals', cookieOptions)
      res.cookie(heroku.ENTRY_SERVICE_UPDATES_COOKIE, 'on', cookieOptions)
      hideUpdates(
        res,
        heroku.ENTRY_SERVICE_UPDATES.filter((update) => update.startsRead).map(
          (update) => update.id
        )
      )
      res.redirect(`${BASE_PATH}/live-animals`)
    })
    router.get(`${BASE_PATH}/hide-service-update`, (req, res) => {
      markRead(req, res, String(req.query.id || ''))
      res.redirect(dashboardPath(res))
    })
    router.post(`${BASE_PATH}/mark-service-update-read`, (req, res) => {
      markRead(req, res, String((req.body && req.body.id) || ''))
      res.redirect(`${BASE_PATH}/service-updates`)
    })
    router.post(`${BASE_PATH}/mark-service-update-unread`, (req, res) => {
      const id = String((req.body && req.body.id) || '')
      hideUpdates(
        res,
        heroku
          .getHiddenEntryServiceUpdateIds(req)
          .filter((hiddenId) => hiddenId !== id)
      )
      res.redirect(`${BASE_PATH}/service-updates#read`)
    })
    return {
      SERVICE_UPDATES_DEMO: `${BASE_PATH}/service-updates-demo`,
      HIDE_SERVICE_UPDATE: `${BASE_PATH}/hide-service-update`,
      MARK_SERVICE_UPDATE_READ: `${BASE_PATH}/mark-service-update-read`,
      MARK_SERVICE_UPDATE_UNREAD: `${BASE_PATH}/mark-service-update-unread`
    }
  }
}

function markRead(req, res, id) {
  const hiddenIds = heroku.getHiddenEntryServiceUpdateIds(req)
  if (!knownUpdate(id)) {
    console.warn('Unknown service update id %s, nothing marked read', id)
    return
  }
  if (hiddenIds.includes(id)) {
    console.warn('Service update %s already read, nothing changed', id)
    return
  }
  hiddenIds.push(id)
  hideUpdates(res, hiddenIds)
}

const hooks = {
  ...mockSignIn({
    registersDefraAccount: true,
    clears: ['signInMethod'],
    signOutTo: 'start'
  }),

  context(ctx) {
    heroku.applyEntryType(ctx.req, ctx.res, () => undefined)
  },

  start: {
    get(ctx) {
      ctx.res.clearCookie(heroku.ENTRY_SERVICE_UPDATES_COOKIE, {
        path: BASE_PATH
      })
    }
  },

  'live-animals': viaHeroku,
  'germinal-products': viaHeroku,
  templates: viaHeroku,
  'create-template': viaHeroku,
  'view-template': viaHeroku,
  'delete-template': viaHeroku,
  'discard-template': viaHeroku,
  'address-book': viaHeroku,
  'service-updates': serviceUpdatesPage,
  'marine-fish': placeholderPage('marine-fish'),
  'high-risk-plants': placeholderPage('high-risk-plants')
}

CHOOSE_PAGES.forEach((id) => {
  hooks[id] = id === 'choose' ? choosePage : { get: chooseTypes }
})

module.exports = converted.withHooks(hooks)
