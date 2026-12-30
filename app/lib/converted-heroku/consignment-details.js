const commodities = require('./commodities')
const { errorListOf, refusal } = require('./page-errors')
const { isWholeNumberOfAtLeastOne, listedAnswer } = require('./posted-values')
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

function germinalErrors(answers, words) {
  const quantityErrors = Object.entries(answers.germinalQuantity)
    .filter(([, answer]) => !isWholeNumberOfAtLeastOne(answer))
    .map(([speciesId, answer]) => [
      `germinalQuantity-${speciesId}`,
      {
        text: answer
          ? words.germinal.errors.quantityInvalid
          : words.germinal.errors.quantityMissing,
        href: `#quantity-${speciesId}`
      }
    ])
  const packagesErrors = Object.entries(answers.germinalPackages)
    .filter(([, answer]) => answer && !isWholeNumberOfAtLeastOne(answer))
    .map(([speciesId]) => [
      `germinalPackages-${speciesId}`,
      {
        text: words.germinal.errors.packagesInvalid,
        href: `#number-of-packages-${speciesId}`
      }
    ])
  const temperatureErrors = answers.storageTemperature
    ? []
    : [
        [
          'storageTemperature',
          {
            text: words.germinal.errors.temperatureMissing,
            href: '#storage-temperature'
          }
        ]
      ]
  return Object.fromEntries([
    ...quantityErrors,
    ...packagesErrors,
    ...temperatureErrors
  ])
}

const answersOf = (ctx, speciesIds) => {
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
  return ctx.data.germinalProductsOnly
    ? {
        numberOfAnimals: answers.numberOfAnimals,
        germinalQuantity: answersBySpeciesOf(
          ctx.body,
          'germinalQuantity',
          speciesIds
        ),
        germinalPackages: answersBySpeciesOf(
          ctx.body,
          'germinalPackages',
          speciesIds
        ),
        storageTemperature: listedAnswer(ctx, {
          field: 'storageTemperature',
          options: ctx.page.content.text.germinal.temperature.options
        })
      }
    : answers
}

const errorsOf = (ctx, answers) => {
  const words = ctx.page.content.text
  return ctx.data.germinalProductsOnly
    ? germinalErrors(answers, words)
    : numberOfAnimalsErrors(answers.numberOfAnimals, words)
}

const temperatureItemsOf = (ctx, selected) =>
  ctx.page.content.text.germinal.temperature.options.map(({ value, text }) => ({
    value,
    text,
    checked: selected === value
  }))

const consignmentDetailsPageOf = ({
  speciesWithCommonName = false,
  identificationByFieldSet = false
} = {}) => ({
  getOnError: true,

  get(ctx, model) {
    const asksGerminalQuestions = Boolean(ctx.data.germinalProductsOnly)
    const answers = model.values ?? ctx.data
    Object.assign(model, {
      errors: model.errors ?? {},
      errorList: errorListOf(model.errors),
      overviewAddress: overviewAddressOf(ctx),
      showsSpeciesColumn: speciesWithCommonName || asksGerminalQuestions,
      asksGerminalQuestions,
      temperatureItems: asksGerminalQuestions
        ? temperatureItemsOf(ctx, answers.storageTemperature)
        : [],
      selectedCommodityRows: commodities.consignmentRows(ctx.data, {
        speciesWithCommonName
      }),
      commodityGroups: commodities.consignmentGroups(ctx.data, answers, {
        speciesWithCommonName
      })
    })
  },

  validate(ctx) {
    const removal = commodities.requestedRemoval(ctx)
    if (removal) {
      return { ok: true, value: { removal } }
    }
    const answers = answersOf(ctx, commodities.chosenSpeciesIds(ctx.data))
    const errors = errorsOf(ctx, answers)
    return Object.keys(errors).length === 0
      ? { ok: true, value: { answers } }
      : refusal({ values: answers, errors })
  },

  process(ctx, { removal, answers }) {
    if (removal) {
      return commodities.applyRemoval(ctx, removal, {
        identificationByFieldSet
      })
    }
    if (!ctx.data.germinalProductsOnly) {
      delete ctx.data.germinalQuantity
      delete ctx.data.germinalPackages
      delete ctx.data.storageTemperature
    }
    Object.assign(ctx.data, answers)
    return returnToOverview(ctx)
  }
})

module.exports = { consignmentDetailsPageOf }
