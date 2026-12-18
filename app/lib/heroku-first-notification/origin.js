const realData = require('../converted-heroku/real-data')
const { readHerokuOnlyData } = require('../converted-heroku/heroku-only-data')
const { errorListOf, refusal } = require('./page-errors')
const { trimmed } = require('../converted-heroku/posted-values')
const { isCountry } = require('./listed-countries')

const prefixOf = (country) => {
  const prefixes = readHerokuOnlyData('country-region-prefixes')
  return Object.hasOwn(prefixes, country) ? prefixes[country] : undefined
}

const regionOfOriginCode = ({ countryOfOrigin, regionOfOriginCodeSuffix }) => {
  const prefix = prefixOf(countryOfOrigin)
  return prefix
    ? `${prefix}-${regionOfOriginCodeSuffix}`
    : regionOfOriginCodeSuffix
}

const originAnswersOf = (body) => ({
  countryOfOrigin: trimmed(body.countryOfOrigin) || null,
  regionOfOriginRequired: trimmed(body.regionOfOriginRequired) || null,
  regionOfOriginCodeSuffix: trimmed(
    body.regionOfOriginCodeSuffix
  ).toUpperCase(),
  internalReference: trimmed(body.internalReference) || null
})

const answersInSession = (data) => ({
  countryOfOrigin: data.countryOfOrigin,
  regionOfOriginRequired: data.regionOfOriginRequired,
  regionOfOriginCodeSuffix: data.regionOfOriginCodeSuffix,
  internalReference: data.internalReference
})

const storeOrigin = (data, answers) => {
  const { countryOfOrigin, regionOfOriginRequired, regionOfOriginCodeSuffix } =
    answers
  const asksForCode = regionOfOriginRequired === 'Yes'
  Object.assign(data, {
    countryOfOrigin,
    regionOfOriginRequired,
    internalReference: answers.internalReference,
    regionOfOriginCodeSuffix: asksForCode ? regionOfOriginCodeSuffix : null,
    regionOfOriginCode:
      asksForCode && countryOfOrigin ? regionOfOriginCode(answers) : null
  })
}

const originPage = {
  getOnError: true,

  get(ctx, model) {
    const answers = model.values ?? answersInSession(ctx.data)
    Object.assign(model, {
      answers,
      errorList: errorListOf(model.errors),
      countriesJson: JSON.stringify(realData.originCountryOptions()),
      countryPrefixesJson: JSON.stringify(
        readHerokuOnlyData('country-region-prefixes')
      ),
      regionOfOriginCodePrefix: prefixOf(answers.countryOfOrigin)
    })
  },

  validate(ctx) {
    const answers = originAnswersOf(ctx.body)
    if (answers.countryOfOrigin && !isCountry(answers.countryOfOrigin)) {
      return refusal({
        values: answers,
        errors: {
          countryOfOrigin: {
            text: ctx.page.content.text.countryError,
            href: '#country-of-origin'
          }
        }
      })
    }
    if (
      answers.regionOfOriginRequired === 'Yes' &&
      !answers.regionOfOriginCodeSuffix
    ) {
      return refusal({
        values: answers,
        errors: {
          regionOfOriginCodeSuffix: {
            text: ctx.page.content.text.regionOfOrigin.codeMissingError,
            href: '#region-of-origin-code-suffix'
          }
        }
      })
    }
    return { ok: true, value: answers }
  },

  process(ctx, answers) {
    storeOrigin(ctx.data, answers)
  }
}

module.exports = { originPage, regionOfOriginCode }
