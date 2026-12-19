const commodities = require('./commodities')
const { searchesGerminalProducts } = require('./notification-types')
const { errorListOf, refusal } = require('./page-errors')
const { listOf } = require('./posted-values')
const {
  overviewAddressOf,
  isSaveAndReturn,
  returnToOverview
} = require('./save-and-return')

const whatAreYouImportingPageOf = ({
  withAddedLiveRows = false,
  identificationByFieldSet = false
} = {}) => ({
  getOnError: true,

  get(ctx, model) {
    Object.assign(model, {
      errorList: errorListOf(model.errors),
      overviewAddress: overviewAddressOf(ctx),
      searchHint: searchesGerminalProducts(ctx.data.notificationType)
        ? ctx.page.content.text.search.germinalHint
        : ctx.page.content.text.search.hint,
      commoditiesSearchJson: JSON.stringify(
        commodities.commoditySearchData(ctx.data.notificationType, {
          withAddedLiveRows
        })
      ),
      commonNamesUrl: commodities.commonNamesUrlOf(ctx.data.notificationType),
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
    commodities.chooseSpecies(ctx.data, speciesIds, {
      identificationByFieldSet
    })
    return returnToOverview(ctx)
  }
})

module.exports = { whatAreYouImportingPageOf }
