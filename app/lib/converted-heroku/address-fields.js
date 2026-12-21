const realData = require('./real-data')

const HOME_COUNTRY = 'United Kingdom'

const ADDRESS_FIELDS = [
  'name',
  'addressLine1',
  'addressLine2',
  'townOrCity',
  'county',
  'postcode',
  'email',
  'phone'
]

const MANUAL_ADDRESS_FIELDS = [...ADDRESS_FIELDS, 'country']

const OPTIONAL_ADDRESS_FIELDS = ['addressLine2', 'county']

const kebabCased = (name) =>
  name.replace(/([A-Z0-9])/g, (letter) => `-${letter.toLowerCase()}`)

const upperFirst = (name) => `${name.charAt(0).toUpperCase()}${name.slice(1)}`

const countryItemsOf = (selected) =>
  [
    { label: HOME_COUNTRY, value: HOME_COUNTRY },
    ...realData.originCountryOptions()
  ]
    .sort((left, right) => left.label.localeCompare(right.label))
    .map(({ label, value }) => ({
      value,
      text: label,
      selected: selected === value
    }))

const homeCountryItems = () => [
  { value: HOME_COUNTRY, text: HOME_COUNTRY, selected: true }
]

const isMissingRequiredField = (field, posted) =>
  !OPTIONAL_ADDRESS_FIELDS.includes(field) && !posted[field]

/**
 * The errors for each required field the posted fields leave empty, in the
 * order of `fields`. `errorOf(field, text)` gives the page's `[key, error]`
 * pair for one field, `text` being that field's words in `words`.
 */
const missingRequiredFieldErrors = ({ fields, posted, words, errorOf }) =>
  Object.fromEntries(
    fields
      .filter((field) => isMissingRequiredField(field, posted))
      .map((field) => errorOf(field, words[field]))
  )

module.exports = {
  ADDRESS_FIELDS,
  HOME_COUNTRY,
  MANUAL_ADDRESS_FIELDS,
  OPTIONAL_ADDRESS_FIELDS,
  countryItemsOf,
  homeCountryItems,
  kebabCased,
  missingRequiredFieldErrors,
  upperFirst
}
