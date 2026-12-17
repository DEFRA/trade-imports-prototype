const realData = require('../converted-heroku/real-data')

const isCountry = (value) =>
  realData.originCountryOptions().some((country) => country.value === value)

module.exports = { isCountry }
