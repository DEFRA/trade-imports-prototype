const realData = require('../converted-heroku/real-data')
const { errorListOf, refusal } = require('./page-errors')
const { listedAnswer, trimmed } = require('./posted-values')
const {
  OVERVIEW_ADDRESS,
  isSaveAndReturn,
  returnToOverview
} = require('./save-and-return')
const {
  arrivalDatePickerBounds,
  storeNeedForTransitCountries
} = require('./transport')

const ANSWER_KEYS = [
  'arrivalDateAtPort',
  'portOfEntry',
  'meansOfTransport',
  'transportIdentification',
  'transportDocumentReference'
]

const portLabels = () =>
  realData.portsOfEntry().map(({ name, code }) => `${name} - ${code}`)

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

const meansOfTransportItems = ({ options, selectOne }, selected) => [
  { value: '', text: selectOne, selected: !selected },
  ...options.map(({ value, text }) => ({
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
      overviewAddress: OVERVIEW_ADDRESS,
      portsOfEntryJson: JSON.stringify(portLabels()),
      meansOfTransportItems: meansOfTransportItems(
        ctx.page.content.text.meansOfTransport,
        answers.meansOfTransport
      ),
      arrivalDateMinDate: minDate,
      arrivalDateMaxDate: maxDate
    })
  },

  validate(ctx) {
    const words = ctx.page.content.text
    const answers = answersOf(ctx, words.meansOfTransport.options)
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
    storeNeedForTransitCountries(ctx.data)
    return returnToOverview(ctx)
  }
}

module.exports = { arrivalDetailsPage }
