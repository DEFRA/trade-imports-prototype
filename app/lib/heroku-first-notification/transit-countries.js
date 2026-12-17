const realData = require('../converted-heroku/real-data')
const { listOf } = require('./posted-values')
const { OVERVIEW_ADDRESS, returnToOverview } = require('./save-and-return')

const transitCountriesPage = {
  get(ctx, model) {
    const transitCountries = listOf(ctx.data.transitCountries)
    Object.assign(model, {
      overviewAddress: OVERVIEW_ADDRESS,
      transitCountries,
      countriesJson: JSON.stringify(realData.originCountryOptions()),
      transitCountriesJson: JSON.stringify(transitCountries)
    })
  },

  validate(ctx) {
    return {
      ok: true,
      value: { transitCountries: listOf(ctx.body.transitCountries) }
    }
  },

  process(ctx, { transitCountries }) {
    ctx.data.transitCountries = transitCountries
    return returnToOverview(ctx)
  }
}

module.exports = { transitCountriesPage }
