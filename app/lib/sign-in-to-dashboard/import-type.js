const { loadJourney } = require('../journey-engine/loader')
const { addressOfPage } = require('../converted-heroku/journey-pages')
const { JOURNEY_ID, BASE_PATH } = require('./journey')
const {
  sessionCookieOptions,
  lastingCookieOptions,
  readCookie
} = require('./journey-cookies')

const IMPORT_TYPE_COOKIE = 'entry-type'
const HIDE_NOTICE_COOKIE = 'entry-hide-next-sign-in-notice'
const CHOOSE_PAGE_IDS = [
  'choose',
  'choose-2',
  'choose-3',
  'choose-4',
  'choose-5',
  'choose-6'
]
const FALLBACK_IMPORT_TYPE = 'live-animals'

const CHOOSE_LAYOUTS = {
  choose: {
    typeLayout: 'cards',
    typeCardsStacked: true,
    typeCodeRightAligned: true
  },
  'choose-5': { typeLayout: 'cards' },
  'choose-6': { typeLayout: 'cards', typeCardsStacked: true }
}

const importTypes = () =>
  loadJourney(JOURNEY_ID).byId.get('choose').content.text.types

const notificationTypeNames = () =>
  loadJourney(JOURNEY_ID).text.notificationTypeNames

const isImportType = (type) => Object.hasOwn(importTypes(), type)

function typeDashboardPageIdOf(notificationTypeName) {
  const names = notificationTypeNames()
  return Object.keys(names).find(
    (type) => names[type].toLowerCase() === notificationTypeName.toLowerCase()
  )
}

const changeImportTypeLinkOf = ({ journey, page }) => ({
  href: addressOfPage(journey, 'choose'),
  text: page.content.text.dashboard.changeImportType
})

function chosenImportTypeOf({ res }) {
  const { importType, importTypeName } = res.locals
  return importType ? { id: importType, name: importTypeName } : undefined
}

function importTypeIdFromCookie(req) {
  const type = readCookie(req, IMPORT_TYPE_COOKIE)
  return isImportType(type) ? type : ''
}

function dashboardPathOf(res, pageId) {
  if (!res.locals.importType) {
    console.warn('No import type chosen, dashboard falls back', {
      journeyId: JOURNEY_ID,
      pageId,
      fallbackType: FALLBACK_IMPORT_TYPE
    })
  }
  return `${BASE_PATH}/${res.locals.importType || FALLBACK_IMPORT_TYPE}`
}

function chooseImportType(res, type) {
  res.cookie(IMPORT_TYPE_COOKIE, type, sessionCookieOptions)
}

function applyChosenImportType(req, res) {
  const type = importTypeIdFromCookie(req)
  if (type) {
    res.locals.importType = type
    res.locals.importTypeName = notificationTypeNames()[type]
  }
}

function chooseTypeItems(page) {
  const wording = importTypes()
  const own = page.content.text.types || wording
  return Object.keys(wording).map((type) => ({
    code: wording[type].code,
    cardLabel: own[type]?.cardLabel ?? wording[type].cardLabel,
    hint: own[type]?.hint,
    href: `${BASE_PATH}/go/${type}`
  }))
}

function chooseModel(ctx, model) {
  const pageId = ctx.page.id
  Object.assign(model, CHOOSE_LAYOUTS[pageId], {
    showNextSignInNotice: readCookie(ctx.req, HIDE_NOTICE_COOKIE) !== 'yes',
    hideNextSignInNoticeHref: `${BASE_PATH}/hide-next-sign-in-notice?from=${pageId}`,
    typeItems: chooseTypeItems(ctx.page)
  })
}

function hideNextSignInNotice(req, res) {
  const knownPage = CHOOSE_PAGE_IDS.includes(req.query.from)
  const returnPage = knownPage ? req.query.from : 'choose'
  if (knownPage) {
    console.info('Next sign-in notice hidden', {
      journeyId: JOURNEY_ID,
      pageId: 'choose',
      returnedTo: returnPage
    })
  } else {
    console.warn('Unknown page on hiding the next sign-in notice', {
      journeyId: JOURNEY_ID,
      pageId: 'choose',
      page: String(req.query.from)
    })
  }
  res.cookie(HIDE_NOTICE_COOKIE, 'yes', lastingCookieOptions)
  res.redirect(`${BASE_PATH}/${returnPage}`)
}

function goToImportType(req, res) {
  const type = String(req.params.type || '')
  if (!isImportType(type)) {
    console.warn('Unknown import type, back to choose', {
      journeyId: JOURNEY_ID,
      pageId: 'choose',
      type
    })
    res.redirect(`${BASE_PATH}/choose`)
    return
  }
  console.info('Import type chosen', {
    journeyId: JOURNEY_ID,
    pageId: 'choose',
    type
  })
  chooseImportType(res, type)
  res.redirect(`${BASE_PATH}/${type}`)
}

const choosePage = {
  get: chooseModel,
  routes(router) {
    router.get(`${BASE_PATH}/hide-next-sign-in-notice`, hideNextSignInNotice)
    router.get(`${BASE_PATH}/go/:type`, goToImportType)
    return {
      HIDE_NEXT_SIGN_IN_NOTICE: `${BASE_PATH}/hide-next-sign-in-notice`,
      GO_TO_TYPE: `${BASE_PATH}/go/:type`
    }
  }
}

const placeholderDashboardPage = (type) => ({
  get(ctx, model) {
    model.placeholderTypeName = notificationTypeNames()[type]
    model.changeImportType = changeImportTypeLinkOf(ctx)
  }
})

module.exports = {
  IMPORT_TYPE_COOKIE,
  isImportType,
  typeDashboardPageIdOf,
  changeImportTypeLinkOf,
  chosenImportTypeOf,
  FALLBACK_IMPORT_TYPE,
  CHOOSE_PAGE_IDS,
  applyChosenImportType,
  chooseImportType,
  dashboardPathOf,
  choosePage,
  chooseModel,
  placeholderDashboardPage
}
