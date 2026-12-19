import { vi } from 'vitest'
import commodities from '../app/lib/converted-heroku/commodities'
import { submitNotification } from '../app/lib/heroku-first-notification/submission'
import { expectOneLog, journeyContext } from './converted-journey-context'

export const JOURNEY_ID = 'heroku-first-notification'

const rootJourney = journeyContext(JOURNEY_ID)

export const {
  journeySession,
  pageWordsOf,
  pageLinksOf,
  completeSession,
  contextForPage,
  withPageWords,
  pageAddressOf
} = rootJourney

const OVERVIEW_LINK = {
  goto: 'notification-hub',
  text: 'Notification overview'
}

export const contextWith = (options = {}) =>
  rootJourney.contextWith({
    links: options.pageId ? undefined : [OVERVIEW_LINK],
    ...options
  })

export const expectUnlistedAnswerWarning = (warn, field, ctx) =>
  expectOneLog(warn, 'Unlisted answer ignored', { field }, ctx ?? contextWith())

export const speciesIdOf = (commodityId) =>
  commodities.liveCommodities().find(({ id }) => id === commodityId).species[0]
    .id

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
