const { errorListOf, refusal } = require('./page-errors')
const { declarationDate, submitNotification } = require('./submission')

const isTicked = (value) => [].concat(value ?? []).includes('yes')

/**
 * The declaration page's hooks.
 * @param {object} [options]
 * @param {object} [options.identificationOptions] The options the journey names species and chooses identification fields with.
 */
const declarationPageOf = ({ identificationOptions } = {}) => ({
  getOnError: true,

  get(ctx, model) {
    Object.assign(model, {
      errors: model.errors ?? {},
      errorList: errorListOf(model.errors),
      declarationDate: declarationDate()
    })
  },

  validate(ctx) {
    if (isTicked(ctx.body.declarationConfirmed)) {
      return { ok: true, value: {} }
    }
    return refusal({
      values: {},
      errors: {
        declarationConfirmed: {
          text: ctx.page.content.text.errors.declarationConfirmed,
          href: '#declaration-confirmed'
        }
      }
    })
  },

  process(ctx) {
    submitNotification(ctx, ctx.page.content.text, { identificationOptions })
  }
})

module.exports = { declarationPageOf }
