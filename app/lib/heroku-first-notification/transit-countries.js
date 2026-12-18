const realData = require('../converted-heroku/real-data')
const { listOf } = require('../converted-heroku/posted-values')
const { overviewAddressOf, returnToOverview } = require('./save-and-return')

const transitCountriesPage = {
  get(ctx, model) {
    const transitCountries = listOf(
      ctx.data.transitCountries,
      'transitCountries'
    )
    Object.assign(model, {
      overviewAddress: overviewAddressOf(ctx),
      transitCountries,
      countriesJson: JSON.stringify(realData.originCountryOptions()),
      transitCountriesJson: JSON.stringify(transitCountries)
    })
  },

  validate(ctx) {
    return {
      ok: true,
      value: {
        transitCountries: listOf(ctx.body.transitCountries, 'transitCountries')
      }
    }
  },

  process(ctx, { transitCountries }) {
    ctx.data.transitCountries = transitCountries
    return returnToOverview(ctx)
  }
}

module.exports = { transitCountriesPage }
