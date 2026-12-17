const realData = require('../../../converted-heroku/real-data')
const generatedCommodities = require('./generated/commodities-germinal.json')

const germinalCertificationPurposeOptions = [
  'Breeding and/or production',
  'Approved bodies',
  'Other'
]

function germinalCommodity (entry) {
  return {
    isGerminalProduct: true,
    identifiers: [],
    certificationPurposeOptions: germinalCertificationPurposeOptions,
    packagingFields: [],
    ...entry
  }
}

const herokuGerminalCommodities = generatedCommodities.map(germinalCommodity).sort((a, b) =>
  a.name.localeCompare(b.name, 'en', { sensitivity: 'base' })
)

module.exports = realData.germinalCommodities({
  rows: herokuGerminalCommodities,
  shapeAddedRow: germinalCommodity
})
