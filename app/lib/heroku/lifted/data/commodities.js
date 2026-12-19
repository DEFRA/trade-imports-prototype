const realData = require('../../../converted-heroku/real-data')
const generatedCommodities = require('./generated/commodities-live.json')
const curatedFieldsById = require('./commodity-curated')

function withCuratedFields ({ species, ...commodity }) {
  return {
    ...commodity,
    ...(curatedFieldsById[commodity.id] || { identifiers: [] }),
    species
  }
}

const herokuCommodities = generatedCommodities.map(withCuratedFields).sort((a, b) =>
  a.name.localeCompare(b.name, 'en', { sensitivity: 'base' })
)

module.exports = realData.liveAnimalCommodities({
  rows: herokuCommodities,
  shapeAddedRow: withCuratedFields
})
