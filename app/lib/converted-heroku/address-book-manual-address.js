const {
  MANUAL_ADDRESS_FIELDS,
  HOME_COUNTRY,
  kebabCased,
  missingRequiredFieldErrors,
  upperFirst
} = require('./address-fields')
const { trimmed } = require('./posted-values')

const ADDRESS_BOOK_MANUAL_FIELDS = MANUAL_ADDRESS_FIELDS.map((field) =>
  field === 'name' ? 'nameOrOrganisation' : field
)

/**
 * An address book address with every field empty and the home country.
 */
const emptyManualAddress = () => ({
  ...Object.fromEntries(ADDRESS_BOOK_MANUAL_FIELDS.map((field) => [field, ''])),
  country: HOME_COUNTRY
})

const postedFieldName = (field) => `addressBookManual${upperFirst(field)}`

/**
 * The address book address a form posted, each field trimmed.
 */
const postedManualAddress = (body) =>
  Object.fromEntries(
    ADDRESS_BOOK_MANUAL_FIELDS.map((field) => [
      field,
      trimmed(body[postedFieldName(field)])
    ])
  )

/**
 * The errors of an address book address's required fields left empty, by
 * posted field name, with the words given.
 */
const manualAddressErrors = (manualAddress, words) =>
  missingRequiredFieldErrors({
    fields: ADDRESS_BOOK_MANUAL_FIELDS,
    posted: manualAddress,
    words: words.errors,
    errorOf: (field, text) => [
      postedFieldName(field),
      { text, href: `#address-book-manual-${kebabCased(field)}` }
    ]
  })

module.exports = {
  emptyManualAddress,
  manualAddressErrors,
  postedManualAddress
}
