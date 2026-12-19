import { afterEach, beforeEach, expect, vi } from 'vitest'
import { loadJourney } from '../app/lib/journey-engine/loader'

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
      byId: journey.byId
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

  const withPageWords = (ctx, pageId, changeWords) => {
    const page = ctx.journey.byId.get(pageId)
    const byId = new Map(ctx.journey.byId)
    byId.set(pageId, {
      ...page,
      content: { ...page.content, text: changeWords(page.content.text) }
    })
    return { ...ctx, journey: { ...ctx.journey, byId } }
  }

  return {
    journeySession: () => journey.session,
    contextWith,
    pageWordsOf,
    pageLinksOf,
    completeSession,
    contextForPage,
    withPageWords,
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

export const expectOneLog = (spy, message, details, ctx) => {
  expect(spy).toHaveBeenCalledTimes(1)
  expect(spy).toHaveBeenCalledWith(message, {
    journeyId: ctx.journey.id,
    pageId: ctx.page.id,
    ...details
  })
}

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
