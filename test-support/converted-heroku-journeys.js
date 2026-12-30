const { getJourneys } = require('../app/config/shared/journeys')
const { loadJourney } = require('../app/lib/journey-engine/loader')
const {
  CONVERTED_LAYOUT
} = require('../app/lib/converted-heroku-convention/breaches')

const convertedHerokuJourneys = () =>
  getJourneys()
    .filter((card) => card.source === 'content' && !card.error)
    .map((card) => ({ journeyId: card.id, journey: loadJourney(card.id) }))
    .filter(({ journey }) => journey.layout === CONVERTED_LAYOUT)

module.exports = { convertedHerokuJourneys }
