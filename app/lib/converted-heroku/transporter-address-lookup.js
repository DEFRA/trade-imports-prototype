const { lookupPostcode } = require('../postcode-lookup/lookup-postcode')
const { filled } = require('./filled-text')
const { trimmed } = require('./posted-values')

const BLANK_ADDRESS = {
  addressLine1: '',
  addressLine2: '',
  townOrCity: '',
  county: '',
  postcode: ''
}

const POSTCODE_ERROR_HREF = '#address-postcode'
const ADDRESS_ERROR_HREF = '#address-result'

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

const postcodeRefusal = (text, postcode) => ({
  step: 'postcode',
  postcode,
  errors: { addressPostcode: { text, href: POSTCODE_ERROR_HREF } }
})

/**
 * The step an address lookup moves to when the visitor finds an address
 * (`find`) or chooses one from the results (`choose`), looked up from the
 * posted postcode: `{ step, postcode, resultItems?, address?, errors }`.
 * `acceptsPostcode` says whether a found postcode may be used on the page.
 * `words` holds the page file's lookup error texts.
 */
async function lookupStepOf({ action, body, acceptsPostcode, words }) {
  const posted = trimmed(body.addressPostcode)
  const lookup = await lookupPostcode(posted)
  if (lookup.status === 'missing') {
    return postcodeRefusal(words.lookupPostcodeMissing, posted)
  }
  if (lookup.status === 'invalid' || !acceptsPostcode(lookup.postcode)) {
    return postcodeRefusal(words.lookupPostcodeInvalid, posted)
  }
  if (lookup.status === 'none') {
    return postcodeRefusal(
      filled(words.lookupNoAddresses, { postcode: lookup.postcode }),
      lookup.postcode
    )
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
  const chosenIndex = trimmed(body.addressBookLookupAddressId)
  const chosen = /^\d+$/.test(chosenIndex)
    ? lookup.addresses[Number(chosenIndex)]
    : undefined
  if (chosen === undefined) {
    return {
      step: 'results',
      postcode: lookup.postcode,
      resultItems,
      errors: {
        addressBookLookupAddressId: {
          text: words.lookupAddressNotSelected,
          href: ADDRESS_ERROR_HREF
        }
      }
    }
  }
  return {
    step: 'details',
    postcode: lookup.postcode,
    address: addressFieldsOf(chosen, lookup.postcode),
    errors: {}
  }
}

module.exports = { BLANK_ADDRESS, lookupStepOf }
