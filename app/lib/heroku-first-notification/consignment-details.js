const commodities = require('./commodities')
const { errorListOf, refusal } = require('./page-errors')
const {
  isWholeNumberOfAtLeastOne
} = require('../converted-heroku/posted-values')
const { overviewAddressOf, returnToOverview } = require('./save-and-return')

const answersBySpeciesOf = (body, field, speciesIds) =>
  Object.fromEntries(
    speciesIds.map((speciesId) => {
      const answer = body[field]?.[speciesId] ?? body[`${field}[${speciesId}]`]
      return [speciesId, String(answer ?? '').trim()]
    })
  )

function numberOfAnimalsErrors(numberOfAnimals, words) {
  return Object.fromEntries(
    Object.entries(numberOfAnimals)
      .filter(([, answer]) => !isWholeNumberOfAtLeastOne(answer))
      .map(([speciesId, answer]) => [
        `numberOfAnimals-${speciesId}`,
        {
          text: answer
            ? words.errors.numberOfAnimalsInvalid
            : words.errors.numberOfAnimalsMissing,
          href: `#number-of-animals-${speciesId}`
        }
      ])
  )
}

const consignmentDetailsPage = {
  getOnError: true,

  get(ctx, model) {
    Object.assign(model, {
      errors: model.errors ?? {},
      errorList: errorListOf(model.errors),
      overviewAddress: overviewAddressOf(ctx),
      selectedCommodityRows: commodities.consignmentRows(ctx.data),
      commodityGroups: commodities.consignmentGroups(
        ctx.data,
        model.values ?? ctx.data
      )
    })
  },

  validate(ctx) {
    const removal = commodities.requestedRemoval(ctx)
    if (removal) {
      return { ok: true, value: { removal } }
    }
    const speciesIds = commodities.chosenSpeciesIds(ctx.data)
    const answers = {
      numberOfAnimals: answersBySpeciesOf(
        ctx.body,
        'numberOfAnimals',
        speciesIds
      ),
      numberOfPackages: answersBySpeciesOf(
        ctx.body,
        'numberOfPackages',
        speciesIds
      )
    }
    const errors = numberOfAnimalsErrors(
      answers.numberOfAnimals,
      ctx.page.content.text
    )
    return Object.keys(errors).length === 0
      ? { ok: true, value: { answers } }
      : refusal({ values: answers, errors })
  },

  process(ctx, { removal, answers }) {
    if (removal) {
      return commodities.applyRemoval(ctx, removal)
    }
    Object.assign(ctx.data, answers)
    return returnToOverview(ctx)
  }
}

module.exports = { consignmentDetailsPage }
