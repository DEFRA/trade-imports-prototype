const { errorListOf, refusal } = require('../converted-heroku/page-errors')
const { trimmed } = require('../converted-heroku/posted-values')
const {
  overviewAddressOf,
  isSaveAndReturn,
  returnToOverview
} = require('../converted-heroku/save-and-return')

function grossWeightErrorOf(ctx, grossWeight) {
  const { missing, notPositive } = ctx.page.content.text.errors.grossWeight
  if (!grossWeight) {
    return missing
  }
  return /^\d+(\.\d+)?$/.test(grossWeight) && Number(grossWeight) > 0
    ? undefined
    : notPositive
}

const grossWeightPage = {
  getOnError: true,

  get(ctx, model) {
    const errors = model.errors ?? {}
    Object.assign(model, {
      errors,
      errorList: errorListOf(errors),
      overviewAddress: overviewAddressOf(ctx),
      grossWeight: model.values?.grossWeight ?? ctx.data.grossWeight ?? ''
    })
  },

  validate(ctx) {
    const grossWeight = trimmed(ctx.body.grossWeight)
    const text = isSaveAndReturn(ctx)
      ? undefined
      : grossWeightErrorOf(ctx, grossWeight)
    if (!text) {
      return { ok: true, value: { grossWeight } }
    }
    return refusal({
      values: { grossWeight },
      errors: { grossWeight: { text, href: '#gross-weight' } }
    })
  },

  process(ctx, { grossWeight }) {
    ctx.data.grossWeight = grossWeight
    return returnToOverview(ctx)
  }
}

module.exports = { grossWeightPage }
