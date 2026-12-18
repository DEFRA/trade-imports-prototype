import { afterEach, beforeEach, expect, vi } from 'vitest'
import commodities from '../app/lib/heroku-first-notification/commodities'
import { submitNotification } from '../app/lib/heroku-first-notification/submission'
import { loadJourney } from '../app/lib/journey-engine/loader'

export const JOURNEY_ID = 'heroku-first-notification'

const journey = loadJourney(JOURNEY_ID)

export const contextWith = ({
  body = {},
  data = {},
  words = {},
  links = [],
  query = {},
  pageId = 'page-id'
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

export const expectOneLog = (spy, message, details, ctx) => {
  expect(spy).toHaveBeenCalledTimes(1)
  expect(spy).toHaveBeenCalledWith(message, {
    journeyId: ctx.journey.id,
    pageId: ctx.page.id,
    ...details
  })
}

export const expectUnlistedAnswerWarning = (warn, field, ctx) =>
  expectOneLog(warn, 'Unlisted answer ignored', { field }, ctx ?? contextWith())

export const pageAddressOf = (pageId) => journey.byId.get(pageId).path

export const quietSubmissionLog = () =>
  vi.spyOn(console, 'info').mockImplementation(() => {})

export const sessionWithSubmittedNotifications = (count) => {
  quietSubmissionLog()
  const data = completeSession()
  const ctx = contextWith({ data })
  const declarationWords = pageWordsOf('declaration')
  for (let number = 1; number <= count; number++) {
    data.notificationReference = `GBN-TEST-${number}`
    submitNotification(
      ctx,
      declarationWords,
      new Date(2026, 11, 17, 10, number)
    )
  }
  return data
}

export const dogSession = () => {
  const data = completeSession()
  const dogSpeciesId = speciesIdOf('dog')
  commodities.chooseSpecies(data, [dogSpeciesId])
  data.numberOfAnimals = { [dogSpeciesId]: '1' }
  return data
}
