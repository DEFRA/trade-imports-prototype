const commodities = require('./commodities')
const { errorListOf, refusal } = require('./page-errors')
const { listOf } = require('../converted-heroku/posted-values')
const {
  overviewAddressOf,
  isSaveAndReturn,
  returnToOverview
} = require('./save-and-return')

const whatAreYouImportingPage = {
  getOnError: true,

  get(ctx, model) {
    Object.assign(model, {
      errorList: errorListOf(model.errors),
      overviewAddress: overviewAddressOf(ctx),
      commoditiesSearchJson: JSON.stringify(commodities.commoditySearchData()),
      commonNamesUrl: commodities.COMMON_NAMES_URL,
      commoditySelectionsJson: JSON.stringify(
        commodities.searchSelectionsOf(ctx.data)
      )
    })
  },

  validate(ctx) {
    const speciesIds = commodities.knownSpeciesIdsOf(
      listOf(ctx.body.selectedSpecies, 'selectedSpecies')
    )
    if (isSaveAndReturn(ctx) || speciesIds.length > 0) {
      return { ok: true, value: { speciesIds } }
    }
    return refusal({
      values: {},
      errors: {
        commoditySearch: {
          text: ctx.page.content.text.search.missingError,
          href: '#commodity-search'
        }
      }
    })
  },

  process(ctx, { speciesIds }) {
    commodities.chooseSpecies(ctx.data, speciesIds)
    return returnToOverview(ctx)
  }
}

module.exports = { whatAreYouImportingPage }
