const { addressOfPage } = require('../converted-heroku/journey-pages')
const { errorListOf, refusal } = require('../converted-heroku/page-errors')
const { listedAnswer } = require('../converted-heroku/posted-values')
const {
  isSaveAndReturn,
  overviewAddressOf,
  returnToOverview
} = require('../converted-heroku/save-and-return')
const {
  applyTransporterTypeFlowChoice,
  logOf
} = require('../converted-heroku/transporter')
const {
  isTransporterTypeFlowOn,
  transporterTypeOf
} = require('../converted-heroku/transporters')

const transporterTypePage = {
  getOnError: true,

  load(ctx) {
    applyTransporterTypeFlowChoice(ctx)
    if (isTransporterTypeFlowOn(ctx.data)) {
      return undefined
    }
    console.warn(
      'Transporter type flow off, redirected to the transporter page',
      logOf(ctx)
    )
    return { redirect: addressOfPage(ctx.journey, 'transporter') }
  },

  get(ctx, model) {
    const errors = model.errors ?? {}
    const selectedType =
      model.values?.transporterType ??
      transporterTypeOf(ctx.data.transporter?.type)
    Object.assign(model, {
      errors,
      errorList: errorListOf(errors),
      overviewAddress: overviewAddressOf(ctx),
      transporterTypeItems: ctx.page.content.text.options.map(
        ({ value, text, hint }) => ({
          value,
          text,
          hint: { text: hint },
          checked: selectedType === value
        })
      )
    })
  },

  validate(ctx) {
    if (isSaveAndReturn(ctx)) {
      return { ok: true, value: {} }
    }
    const { options, errors } = ctx.page.content.text
    const transporterType = listedAnswer(ctx, {
      field: 'transporterType',
      options
    })
    if (transporterType) {
      return { ok: true, value: { transporterType } }
    }
    return refusal({
      values: {},
      errors: {
        transporterType: {
          text: errors.transporterType,
          href: '#transporter-type'
        }
      }
    })
  },

  process(ctx, { transporterType }) {
    if (isSaveAndReturn(ctx)) {
      return returnToOverview(ctx)
    }
    console.info(
      'Transporter type chosen, sent to its transporters',
      logOf(ctx, { transporterType })
    )
    return {
      redirect: addressOfPage(ctx.journey, 'transporter', {
        type: transporterType
      })
    }
  }
}

module.exports = { transporterTypePage }
