const { lookupPostcode } = require('../postcode-lookup/lookup-postcode')
const {
  formatPostcode,
  isFullPostcode,
  normalisePostcode
} = require('../postcode-lookup/postcode')
const { filled } = require('./filled-text')
const { trimmed } = require('./posted-values')

const BLANK_ADDRESS = {
  addressLine1: '',
  addressLine2: '',
  townOrCity: '',
  county: '',
  postcode: ''
}

function addressFieldsOf(registeredOffice, postcode) {
  const parts = registeredOffice.split(', ')
  return {
    ...BLANK_ADDRESS,
    addressLine1: parts[0],
    addressLine2: parts.length > 2 ? parts.slice(1, -1).join(', ') : '',
    townOrCity: parts.length > 1 ? parts.at(-1) : '',
    postcode
  }
}

function resultItemsOf(addresses, postcode) {
  const seen = new Set()
  return addresses
    .map((registeredOffice, index) => ({
      value: String(index),
      text: `${registeredOffice}, ${postcode}`
    }))
    .filter(({ text }) => !seen.has(text) && seen.add(text))
}

const postcodeRefusal = ({ text, postcode, field, href }) => ({
  step: 'postcode',
  postcode,
  errors: { [field]: { text, href } }
})

/**
 * The posted postcode, formatted, when it is a full UK postcode the page
 * accepts: `{ postcode }`. Otherwise `{ refusal }`, holding the missing or
 * invalid text as the error on `field`, linked to `href`.
 */
function checkedPostcode(
  posted,
  { acceptsPostcode = () => true, missingText, invalidText, field, href }
) {
  const normalised = normalisePostcode(posted)
  if (!normalised) {
    return {
      refusal: postcodeRefusal({
        text: missingText,
        postcode: posted,
        field,
        href
      })
    }
  }
  const postcode = isFullPostcode(normalised)
    ? formatPostcode(normalised)
    : undefined
  if (!postcode || !acceptsPostcode(postcode)) {
    return {
      refusal: postcodeRefusal({
        text: invalidText,
        postcode: posted,
        field,
        href
      })
    }
  }
  return { postcode }
}

/**
 * The fields of the address at the posted index of a postcode's found
 * addresses, or nothing when the index is not a whole number or names no
 * address.
 */
function chosenFoundAddress({ addresses, postcode }, postedIndex) {
  if (!/^\d+$/.test(postedIndex)) {
    return undefined
  }
  const registeredOffice = addresses[Number(postedIndex)]
  return registeredOffice === undefined
    ? undefined
    : addressFieldsOf(registeredOffice, postcode)
}

/**
 * The step an address lookup moves to when the visitor finds an address
 * (`find`) or chooses one from the results (`choose`), looked up from the
 * posted postcode: `{ step, postcode, resultItems?, address?, errors }`.
 * `acceptsPostcode` says whether a found postcode may be used on the page.
 * `words` holds the page file's lookup error texts.
 */
async function lookupStepOf({ action, body, acceptsPostcode, words }) {
  const postcodeError = { field: 'addressPostcode', href: '#address-postcode' }
  const checked = checkedPostcode(trimmed(body.addressPostcode), {
    acceptsPostcode,
    missingText: words.lookupPostcodeMissing,
    invalidText: words.lookupPostcodeInvalid,
    ...postcodeError
  })
  if (checked.refusal) {
    return checked.refusal
  }
  const lookup = await lookupPostcode(checked.postcode)
  if (lookup.status === 'none') {
    return postcodeRefusal({
      text: filled(words.lookupNoAddresses, { postcode: lookup.postcode }),
      postcode: lookup.postcode,
      ...postcodeError
    })
  }
  const resultItems = resultItemsOf(lookup.addresses, lookup.postcode)
  if (action === 'find') {
    return {
      step: 'results',
      postcode: lookup.postcode,
      resultItems,
      errors: {}
    }
  }
  const address = chosenFoundAddress(
    lookup,
    trimmed(body.addressBookLookupAddressId)
  )
  if (address === undefined) {
    return {
      step: 'results',
      postcode: lookup.postcode,
      resultItems,
      errors: {
        addressBookLookupAddressId: {
          text: words.lookupAddressNotSelected,
          href: '#address-result'
        }
      }
    }
  }
  return {
    step: 'details',
    postcode: lookup.postcode,
    address,
    errors: {}
  }
}

module.exports = {
  BLANK_ADDRESS,
  checkedPostcode,
  chosenFoundAddress,
  resultItemsOf,
  lookupStepOf
}
