const realData = require('../../../converted-heroku/real-data')

const memberStates = [
  'Austria',
  'Belgium',
  'Bulgaria',
  'Croatia',
  'Cyprus',
  'Czech Republic',
  'Denmark',
  'Estonia',
  'Finland',
  'France',
  'Germany',
  'Greece',
  'Hungary',
  'Italy',
  'Latvia',
  'Lithuania',
  'Luxembourg',
  'Malta',
  'Netherlands',
  'Poland',
  'Portugal',
  'Republic of Ireland',
  'Romania',
  'Slovakia',
  'Slovenia',
  'Spain',
  'Sweden'
]

const options = realData.originCountryOptions()

const labels = options.map((option) => option.value)

module.exports = options
module.exports.labels = labels
module.exports.memberStates = memberStates
