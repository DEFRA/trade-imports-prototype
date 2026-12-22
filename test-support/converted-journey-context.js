import { afterEach, beforeEach, expect, vi } from 'vitest'
import commodities from '../app/lib/converted-heroku/commodities'
import { saveDraftNotification } from '../app/lib/converted-heroku/dashboard-notifications'
import { keepAnswersBeforeAmend } from '../app/lib/converted-heroku/notification-mode'
import realData from '../app/lib/converted-heroku/real-data'
import { submitNotification } from '../app/lib/converted-heroku/submission'
import { listedTransporters } from '../app/lib/converted-heroku/transporters'
import { loadJourney } from '../app/lib/journey-engine/loader'

export const speciesIdOf = (commodityId) =>
  commodities.liveCommodities().find(({ id }) => id === commodityId).species[0]
    .id

export const UK_ADDRESS_CATEGORY = 'destination-consignee-importer'

export const ukCategorySession = (extra = {}) => ({
  addressBookAddressCategory: UK_ADDRESS_CATEGORY,
  addressBookAddressType: 'place-of-destination',
  ...extra
})

export const transporterTypeFlowSession = ({ chosen, ...extra } = {}) => ({
  transporterTypeFlow: true,
  ...(chosen
    ? {
        transporterId: chosen.id,
        transporter: { name: chosen.name, type: chosen.type }
      }
    : {}),
  ...extra
})

export const templateBeingMadeSession = ({ name, ...extra } = {}) => ({
  templateBeingMade: name ? { name } : {},
  ...extra
})

export const germinalPackagesSession = (reference, packages) => {
  const data = { notificationReference: reference }
  const [species] = commodities.germinalCommodities()[0].species
  commodities.chooseSpecies(data, [species.id], {
    identificationByFieldSet: true
  })
  data.numberOfPackages = { [species.id]: packages }
  return data
}

export const amendInProgressSession = (reference, extra = {}) => ({
  notificationReference: reference,
  amendedNotificationReference: reference,
  ...extra
})

export const amendStartedSession = (reference, answers) => {
  const data = amendInProgressSession(reference, structuredClone(answers))
  keepAnswersBeforeAmend(data)
  return data
}

export const transporterTypeFlowList = (data) =>
  listedTransporters(data, { transporterTypeFlow: true })

export const snapshotCommercialTransporter = () =>
  realData.transporters().find(({ type }) => type === 'Commercial')

export const submitPage = (page, ctx) => {
  const outcome = page.validate(ctx)
  return outcome.ok ? page.process(ctx, outcome.value) : outcome
}

export const quietInfoLog = () =>
  vi.spyOn(console, 'info').mockImplementation(() => {})

export const journeyContext = (journeyId) => {
  const journey = loadJourney(journeyId)

  const contextWith = ({
    body = {},
    data = {},
    words = {},
    query = {},
    pageId = 'page-id',
    links = journey.byId.get(pageId)?.links ?? []
  } = {}) => ({
    body,
    query,
    data,
    journey: {
      id: journey.id,
      basePath: journey.basePath,
      byId: journey.byId,
      session: journey.session
    },
    page: {
      id: pageId,
      path: journey.byId.get(pageId)?.path ?? `${journey.basePath}/${pageId}`,
      content: { text: words },
      links
    }
  })

  const pageWordsOf = (pageId) => journey.byId.get(pageId).content.text

  const pageLinksOf = (pageId) => journey.byId.get(pageId).links

  const completeSession = () => structuredClone(journey.preview.data)

  const contextForPage = (
    pageId,
    { body = {}, data = completeSession(), query = {} } = {}
  ) =>
    contextWith({
      body,
      data,
      query,
      pageId,
      words: pageWordsOf(pageId),
      links: pageLinksOf(pageId)
    })

  const contextWithChosenImportType = (
    pageId,
    options,
    importTypeId = 'live-animals'
  ) => {
    const ctx = contextForPage(pageId, options)
    return {
      ...ctx,
      res: {
        ...ctx.res,
        locals: { ...ctx.res?.locals, importType: importTypeId }
      }
    }
  }

  const withPageWords = (ctx, pageId, changeWords) => {
    const page = ctx.journey.byId.get(pageId)
    const byId = new Map(ctx.journey.byId)
    byId.set(pageId, {
      ...page,
      content: { ...page.content, text: changeWords(page.content.text) }
    })
    return { ...ctx, journey: { ...ctx.journey, byId } }
  }

  const sessionWithSubmittedNotifications = (count) => {
    const data = completeSession()
    const ctx = contextWith({ data })
    const declarationWords = pageWordsOf('declaration')
    for (let number = 1; number <= count; number++) {
      data.notificationReference = `GBN-TEST-${number}`
      submitNotification(ctx, declarationWords, {
        now: new Date(2026, 11, 17, 10, number)
      })
    }
    return data
  }

  const sessionWithDraftNotifications = (count) => {
    const data = completeSession()
    const ctx = contextWith({ data })
    for (let number = 1; number <= count; number++) {
      data.notificationReference = `GBN-DRAFT-${number}`
      saveDraftNotification(ctx, { now: new Date(2026, 11, 17, 9, number) })
    }
    return data
  }

  return {
    journeySession: () => journey.session,
    contextWith,
    pageWordsOf,
    pageLinksOf,
    completeSession,
    contextForPage,
    contextWithChosenImportType,
    withPageWords,
    sessionWithSubmittedNotifications,
    sessionWithDraftNotifications,
    pageAddressOf: (pageId) => journey.byId.get(pageId).path
  }
}

export const useFixedClock = (now = new Date(2026, 11, 17)) => {
  beforeEach(() => {
    vi.useFakeTimers({ now, toFake: ['Date'] })
  })
  afterEach(() => {
    vi.useRealTimers()
  })
}

const logDetailsOf = (details, ctx) => ({
  journeyId: ctx.journey.id,
  pageId: ctx.page.id,
  ...details
})

export const expectOneLog = (spy, message, details, ctx) => {
  expect(spy).toHaveBeenCalledTimes(1)
  expect(spy).toHaveBeenCalledWith(message, logDetailsOf(details, ctx))
}

export const expectOneLogAmongOthers = (spy, message, details, ctx) =>
  expect(spy.mock.calls.filter(([logged]) => logged === message)).toEqual([
    [message, logDetailsOf(details, ctx)]
  ])

export const expectUnlistedAnswerWarning = (warn, field, ctx) =>
  expectOneLog(warn, 'Unlisted answer ignored', { field }, ctx)

export const recordedRoutes = () => {
  const registered = new Map()
  const record = (method) => (path, handler) =>
    registered.set(`${method} ${path}`, handler)
  return {
    router: { get: record('GET'), post: record('POST') },
    registered,
    handlerOf: (method, path) => registered.get(`${method} ${path}`)
  }
}

export const recordedResponse = () => {
  const response = {
    locals: {},
    cookies: [],
    clearedCookies: [],
    redirects: [],
    cookie: (name, value, options) =>
      response.cookies.push({ name, value, options }),
    clearCookie: (name, options) =>
      response.clearedCookies.push({ name, options }),
    redirect: (address) => response.redirects.push(address)
  }
  return response
}

export const withLinkAddresses = (ctx, addressesByText) => ({
  ...ctx,
  page: {
    ...ctx.page,
    links: ctx.page.links.map((link) =>
      Object.hasOwn(addressesByText, link.text)
        ? { ...link, goto: addressesByText[link.text] }
        : link
    )
  }
})

export const requestWithCookie = (cookie = '') => ({
  headers: { cookie },
  query: {}
})
