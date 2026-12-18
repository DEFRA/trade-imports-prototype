import { afterEach, beforeEach, expect, vi } from 'vitest'
import commodities from '../app/lib/heroku-first-notification/commodities'
import { loadJourney } from '../app/lib/journey-engine/loader'

const JOURNEY_ID = 'heroku-first-notification'

export const contextWith = ({
  body = {},
  data = {},
  words = {},
  links = [],
  pageId = 'page-id',
  withJourneyPages = false
} = {}) => ({
  body,
  data,
  journey: {
    id: 'journey-id',
    basePath: '/journey-base',
    ...(withJourneyPages && { byId: loadJourney(JOURNEY_ID).byId })
  },
  page: {
    id: pageId,
    path: `/journey-base/${pageId}`,
    content: { text: words },
    links
  }
})

export const speciesIdOf = (commodityId) =>
  commodities.liveCommodities().find(({ id }) => id === commodityId).species[0]
    .id

export const journeySession = () => loadJourney(JOURNEY_ID).session

export const pageWordsOf = (pageId) =>
  loadJourney(JOURNEY_ID).byId.get(pageId).content.text

export const pageLinksOf = (pageId) =>
  loadJourney(JOURNEY_ID).byId.get(pageId).links

export const completeSession = () =>
  structuredClone(loadJourney(JOURNEY_ID).preview.data)

export const contextForPage = (
  pageId,
  { body = {}, data = completeSession() } = {}
) =>
  contextWith({
    body,
    data,
    pageId,
    words: pageWordsOf(pageId),
    links: pageLinksOf(pageId),
    withJourneyPages: true
  })

export const withPageWords = (ctx, pageId, changeWords) => {
  const page = ctx.journey.byId.get(pageId)
  const byId = new Map(ctx.journey.byId)
  byId.set(pageId, {
    ...page,
    content: { ...page.content, text: changeWords(page.content.text) }
  })
  return { ...ctx, journey: { ...ctx.journey, byId } }
}

export const useFixedClock = (now = new Date(2026, 11, 17)) => {
  beforeEach(() => {
    vi.useFakeTimers({ now, toFake: ['Date'] })
  })
  afterEach(() => {
    vi.useRealTimers()
  })
}

export const expectUnlistedAnswerWarning = (warn, field, ctx) => {
  expect(warn).toHaveBeenCalledTimes(1)
  expect(warn).toHaveBeenCalledWith('Unlisted answer ignored', {
    journeyId: ctx?.journey.id ?? 'journey-id',
    pageId: ctx?.page.id ?? 'page-id',
    field
  })
}
