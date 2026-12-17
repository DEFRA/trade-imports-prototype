const commodities = require('./commodities')
const { listedAnswer } = require('./posted-values')
const {
  OVERVIEW_ADDRESS,
  isSaveAndReturn,
  returnToOverview
} = require('./save-and-return')

const radioItems = (options, selected) =>
  options.map(({ value, text }) => ({
    value,
    text,
    checked: selected === value
  }))

const additionalAnimalDetailsPage = {
  get(ctx, model) {
    const { certificationPurpose, unweanedAnimals } = ctx.page.content.text
    Object.assign(model, {
      overviewAddress: OVERVIEW_ADDRESS,
      asksAboutUnweanedAnimals: commodities.asksAboutUnweanedAnimals(ctx.data),
      certificationPurposeItems: radioItems(
        certificationPurpose.options,
        ctx.data.certificationPurpose
      ),
      unweanedAnimalsItems: radioItems(
        unweanedAnimals.options,
        ctx.data.unweanedAnimals
      )
    })
  },

  validate(ctx) {
    const { certificationPurpose, unweanedAnimals } = ctx.page.content.text
    const asksAboutUnweanedAnimals = commodities.asksAboutUnweanedAnimals(
      ctx.data
    )
    return {
      ok: true,
      value: {
        answers: {
          certificationPurpose: listedAnswer(ctx, {
            field: 'certificationPurpose',
            options: certificationPurpose.options
          }),
          unweanedAnimals: asksAboutUnweanedAnimals
            ? listedAnswer(ctx, {
                field: 'unweanedAnimals',
                options: unweanedAnimals.options
              })
            : null
        },
        clearedAnswers: asksAboutUnweanedAnimals ? [] : ['unweanedAnimals']
      }
    }
  },

  process(ctx, { answers, clearedAnswers }) {
    const keptAnswers = isSaveAndReturn(ctx)
      ? Object.fromEntries(
          Object.entries(answers).filter(([, answer]) => answer !== null)
        )
      : answers
    Object.assign(ctx.data, keptAnswers)
    for (const cleared of clearedAnswers) {
      ctx.data[cleared] = null
    }
    return returnToOverview(ctx)
  }
}

module.exports = { additionalAnimalDetailsPage }
