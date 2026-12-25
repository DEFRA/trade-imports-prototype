const { errorListOf, refusal } = require('./page-errors')
const { listedAnswer, trimmed } = require('./posted-values')
const {
  overviewAddressOf,
  isSaveAndReturn,
  returnToOverview
} = require('./save-and-return')
const {
  arrivalDatePickerBounds,
  portOfEntryLabels,
  storeNeedForTransitCountries
} = require('./transport')
const { isMakingTemplate } = require('./notification-mode')

const ANSWER_KEYS = [
  'arrivalDateAtPort',
  'portOfEntry',
  'meansOfTransport',
  'transportIdentification',
  'transportDocumentReference'
]

/**
 * The means of transport options a page's words list.
 */
const meansOfTransportOptionsOf = (words) => words.meansOfTransport.options

const answersOf = (ctx, meansOfTransportOptions) => ({
  ...Object.fromEntries(
    ANSWER_KEYS.map((key) => [key, trimmed(ctx.body[key])])
  ),
  meansOfTransport:
    listedAnswer(ctx, {
      field: 'meansOfTransport',
      options: meansOfTransportOptions
    }) ?? ''
})

const answersInSession = (data) =>
  Object.fromEntries(ANSWER_KEYS.map((key) => [key, data[key] ?? '']))

const meansOfTransportItems = (words, selected) => [
  { value: '', text: words.meansOfTransport.selectOne, selected: !selected },
  ...meansOfTransportOptionsOf(words).map(({ value, text }) => ({
    value,
    text,
    selected: selected === value
  }))
]

const arrivalDetailsPage = {
  getOnError: true,

  get(ctx, model) {
    const answers = model.values ?? answersInSession(ctx.data)
    const { minDate, maxDate } = arrivalDatePickerBounds()
    Object.assign(model, {
      answers,
      errors: model.errors ?? {},
      errorList: errorListOf(model.errors),
      overviewAddress: overviewAddressOf(ctx),
      portsOfEntryJson: JSON.stringify(portOfEntryLabels()),
      meansOfTransportItems: meansOfTransportItems(
        ctx.page.content.text,
        answers.meansOfTransport
      ),
      asksArrivalDate: !isMakingTemplate(ctx.data),
      arrivalDateMinDate: minDate,
      arrivalDateMaxDate: maxDate
    })
  },

  validate(ctx) {
    const words = ctx.page.content.text
    const answers = answersOf(ctx, meansOfTransportOptionsOf(words))
    if (isSaveAndReturn(ctx) || answers.meansOfTransport) {
      return { ok: true, value: { answers } }
    }
    return refusal({
      values: answers,
      errors: {
        meansOfTransport: {
          text: words.errors.meansOfTransport,
          href: '#means-of-transport'
        }
      }
    })
  },

  process(ctx, { answers }) {
    Object.assign(
      ctx.data,
      Object.fromEntries(
        Object.entries(answers).map(([key, answer]) => [key, answer || null])
      )
    )
    if (isMakingTemplate(ctx.data)) {
      ctx.data.arrivalDateAtPort = null
    }
    storeNeedForTransitCountries(ctx.data)
    return returnToOverview(ctx)
  }
}

module.exports = { arrivalDetailsPage, meansOfTransportOptionsOf }
