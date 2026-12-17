import { expect } from 'vitest'
import commodities from '../app/lib/heroku-first-notification/commodities'
import { loadJourney } from '../app/lib/journey-engine/loader'

export const contextWith = ({
  body = {},
  data = {},
  words = {},
  links = []
} = {}) => ({
  body,
  data,
  journey: { id: 'journey-id', basePath: '/journey-base' },
  page: {
    id: 'page-id',
    path: '/journey-base/page-id',
    content: { text: words },
    links
  }
})

export const speciesIdOf = (commodityId) =>
  commodities.liveCommodities().find(({ id }) => id === commodityId).species[0]
    .id

export const journeySession = () =>
  loadJourney('heroku-first-notification').session

export const expectUnlistedAnswerWarning = (warn, field) => {
  expect(warn).toHaveBeenCalledTimes(1)
  expect(warn).toHaveBeenCalledWith('Unlisted answer ignored', {
    journeyId: 'journey-id',
    pageId: 'page-id',
    field
  })
}
