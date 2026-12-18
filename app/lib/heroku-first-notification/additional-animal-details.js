const commodities = require('./commodities')
const { listedAnswer } = require('../converted-heroku/posted-values')
const {
  overviewAddressOf,
  isSaveAndReturn,
  returnToOverview
} = require('./save-and-return')

const radioItems = (options, selected) =>
  options.map(({ value, text }) => ({
    value,
    text,
    checked: selected === value
  }))

/**
 * The certification purpose options a page's words list.
 */
const certificationPurposeOptionsOf = (words) =>
  words.certificationPurpose.options

/**
 * The unweaned animals options a page's words list.
 */
const unweanedOptionsOf = (words) => words.unweanedAnimals.options

const additionalAnimalDetailsPage = {
  get(ctx, model) {
    const words = ctx.page.content.text
    Object.assign(model, {
      overviewAddress: overviewAddressOf(ctx),
      asksAboutUnweanedAnimals: commodities.asksAboutUnweanedAnimals(ctx.data),
      certificationPurposeItems: radioItems(
        certificationPurposeOptionsOf(words),
        ctx.data.certificationPurpose
      ),
      unweanedAnimalsItems: radioItems(
        unweanedOptionsOf(words),
        ctx.data.unweanedAnimals
      )
    })
  },

  validate(ctx) {
    const words = ctx.page.content.text
    const asksAboutUnweanedAnimals = commodities.asksAboutUnweanedAnimals(
      ctx.data
    )
    return {
      ok: true,
      value: {
        answers: {
          certificationPurpose: listedAnswer(ctx, {
            field: 'certificationPurpose',
            options: certificationPurposeOptionsOf(words)
          }),
          unweanedAnimals: asksAboutUnweanedAnimals
            ? listedAnswer(ctx, {
                field: 'unweanedAnimals',
                options: unweanedOptionsOf(words)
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

module.exports = {
  additionalAnimalDetailsPage,
  certificationPurposeOptionsOf,
  unweanedOptionsOf
}
