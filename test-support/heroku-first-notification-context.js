import commodities from '../app/lib/converted-heroku/commodities'
import { journeyContext, speciesIdOf } from './converted-journey-context'

export const JOURNEY_ID = 'heroku-first-notification'

const rootJourney = journeyContext(JOURNEY_ID)

export const {
  journeySession,
  pageWordsOf,
  pageLinksOf,
  completeSession,
  contextForPage,
  withPageWords,
  pageAddressOf,
  sessionWithSubmittedNotifications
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

export const dogSession = () => {
  const data = completeSession()
  const dogSpeciesId = speciesIdOf('dog')
  commodities.chooseSpecies(data, [dogSpeciesId])
  data.numberOfAnimals = { [dogSpeciesId]: '1' }
  return data
}
