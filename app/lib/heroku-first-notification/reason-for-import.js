const realData = require('../converted-heroku/real-data')
const { readHerokuOnlyData } = require('../converted-heroku/heroku-only-data')
const { errorListOf, refusal } = require('./page-errors')
const { trimmed } = require('./posted-values')
const { isCountry } = require('./listed-countries')
const {
  OVERVIEW_ADDRESS,
  isSaveAndReturn,
  returnToOverview
} = require('./save-and-return')

const FOLLOW_UP_KEYS = [
  'internalMarketPurpose',
  'transhipmentDestinationCountry',
  'transitExitBorderControlPost',
  'transitDestinationCountry',
  'temporaryAdmissionExitDate',
  'temporaryAdmissionPortOfExit'
]

const ANSWER_KEYS = ['importReason', ...FOLLOW_UP_KEYS]

const isExitBorderControlPost = (value) =>
  readHerokuOnlyData('exit-border-control-posts').some(
    (post) => post.toLowerCase() === trimmed(value).toLowerCase()
  )

function isRealDate(value) {
  const match = trimmed(value).match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/)
  if (!match) {
    return false
  }
  const [day, month, year] = match.slice(1).map(Number)
  const date = new Date(year, month - 1, day)
  return (
    date.getFullYear() === year &&
    date.getMonth() === month - 1 &&
    date.getDate() === day
  )
}

const followUpsOf = (reason, words) =>
  ({
    'Internal market': [
      {
        key: 'internalMarketPurpose',
        href: '#internal-market-purpose',
        isValid: (value) =>
          words.internalMarket.purposes.some(
            (purpose) => purpose.value === value
          ),
        errorOf: () => words.errors.internalMarketPurpose
      }
    ],
    'Transhipment or onward travel': [
      {
        key: 'transhipmentDestinationCountry',
        href: '#transhipment-destination-country',
        isValid: isCountry,
        errorOf: () => words.errors.destinationCountry
      }
    ],
    Transit: [
      {
        key: 'transitExitBorderControlPost',
        href: '#transit-exit-border-control-post',
        isValid: isExitBorderControlPost,
        errorOf: () => words.errors.portOfExit
      },
      {
        key: 'transitDestinationCountry',
        href: '#transit-destination-country',
        isValid: isCountry,
        errorOf: () => words.errors.destinationCountry
      }
    ],
    'Temporary admission horses': [
      {
        key: 'temporaryAdmissionExitDate',
        href: '#temporary-admission-exit-date',
        isValid: isRealDate,
        errorOf: (value) =>
          value ? words.errors.exitDateInvalid : words.errors.exitDateMissing
      },
      {
        key: 'temporaryAdmissionPortOfExit',
        href: '#temporary-admission-port-of-exit',
        isValid: isExitBorderControlPost,
        errorOf: () => words.errors.portOfExit
      }
    ]
  })[reason] ?? []

const reasonOf = (value, words) =>
  words.reasons.some((reason) => reason.value === value) ? value : null

const answersOf = (body) =>
  Object.fromEntries(ANSWER_KEYS.map((key) => [key, trimmed(body[key])]))

const answersInSession = (data) =>
  Object.fromEntries(ANSWER_KEYS.map((key) => [key, data[key]]))

function storedFollowUps({ followUps, answers, keepOnlyValid }) {
  return Object.fromEntries(
    FOLLOW_UP_KEYS.map((key) => {
      const followUp = followUps.find((candidate) => candidate.key === key)
      const value = answers[key]
      const kept =
        followUp && (!keepOnlyValid || followUp.isValid(value)) && value
      return [key, kept || null]
    })
  )
}

const selectItems = ({ options, selected, selectOne }) => [
  { value: '', text: selectOne, selected: !selected },
  ...options.map(({ value, text }) => ({
    value,
    text,
    selected: selected === value
  }))
]

const countryItems = (selected, selectOne) =>
  selectItems({
    options: realData
      .originCountryOptions()
      .map(({ value, label }) => ({ value, text: label })),
    selected,
    selectOne
  })

const exitPostItems = (selected, selectOne) =>
  selectItems({
    options: readHerokuOnlyData('exit-border-control-posts').map((post) => ({
      value: post,
      text: post
    })),
    selected,
    selectOne
  })

const radioItems = (options, selected) =>
  options.map(({ value, text, hint }) => ({
    value,
    text,
    hint: { text: hint },
    checked: selected === value
  }))

const reasonForImportPage = {
  getOnError: true,

  get(ctx, model) {
    const { selectOne, reasons, internalMarket } = ctx.page.content.text
    const answers = model.values ?? answersInSession(ctx.data)
    const errors = model.errors ?? {}
    Object.assign(model, {
      answers,
      errors,
      errorList: errorListOf(model.errors),
      overviewAddress: OVERVIEW_ADDRESS,
      reasonItems: radioItems(reasons, answers.importReason),
      internalMarketPurposeItems: radioItems(
        internalMarket.purposes,
        answers.internalMarketPurpose
      ),
      transhipmentCountryItems: countryItems(
        answers.transhipmentDestinationCountry,
        selectOne
      ),
      transitCountryItems: countryItems(
        answers.transitDestinationCountry,
        selectOne
      ),
      transitPostItems: exitPostItems(
        answers.transitExitBorderControlPost,
        selectOne
      ),
      temporaryPostItems: exitPostItems(
        answers.temporaryAdmissionPortOfExit,
        selectOne
      )
    })
  },

  validate(ctx) {
    const words = ctx.page.content.text
    const answers = answersOf(ctx.body)
    const reason = reasonOf(answers.importReason, words)
    const followUps = followUpsOf(reason, words)
    const value = { answers, reason, followUps }
    if (answers.importReason && !reason) {
      console.warn(
        'Journey %s page %s notification %s: %s is not a listed reason for import, nothing stored',
        ctx.journey.id,
        ctx.page.id,
        ctx.data.notificationReference,
        answers.importReason
      )
      if (!isSaveAndReturn(ctx)) {
        return refusal({
          values: answers,
          errors: {
            importReason: {
              text: words.errors.importReason,
              href: '#import-reason'
            }
          }
        })
      }
    }
    const failing = followUps.filter(
      ({ key, isValid }) => !isValid(answers[key])
    )
    if (isSaveAndReturn(ctx) || failing.length === 0) {
      return { ok: true, value }
    }
    return refusal({
      values: answers,
      errors: Object.fromEntries(
        failing.map(({ key, href, errorOf }) => [
          key,
          { text: errorOf(answers[key]), href }
        ])
      )
    })
  },

  process(ctx, { answers, reason, followUps }) {
    const saveAndReturn = isSaveAndReturn(ctx)
    if (!saveAndReturn || reason) {
      Object.assign(
        ctx.data,
        { importReason: reason },
        storedFollowUps({
          followUps,
          answers,
          keepOnlyValid: saveAndReturn
        })
      )
    }
    return returnToOverview(ctx)
  }
}

module.exports = { reasonForImportPage }
