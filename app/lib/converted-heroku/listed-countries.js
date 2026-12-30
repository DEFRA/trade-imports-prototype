const realData = require('./real-data')

const isCountry = (value) =>
  realData.originCountryOptions().some((country) => country.value === value)

module.exports = { isCountry }
