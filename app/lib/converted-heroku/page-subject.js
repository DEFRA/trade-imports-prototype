const { addressOfPage } = require('./journey-pages')
const { addressSectionNamed } = require('./address-sections')
const { findViewableAddress } = require('./address-book-entries')
const { SECTION_QUERY_NAME } = require('./picker-address')
const { trimmed } = require('./posted-values')

const ADDRESS_ID_QUERY_NAME = 'addressId'
const FROM_QUERY_NAME = 'from'
const RETURN_QUERY_NAME = 'return'
const REFERENCE_QUERY_NAME = 'reference'
const DOCUMENT_ID_QUERY_NAME = 'documentId'
const ADDRESS_CATEGORY_QUERY_NAME = 'category'
const MANAGE_TRANSPORTER_ID_QUERY_NAME = 'manageTransporterId'
const TRANSPORTER_DESIGN_QUERY_NAME = 'transporter-design'
const ADDRESS_BOOK_DESIGN_QUERY_NAME = 'address-book-design'
const ADDRESS_TYPES_DESIGN_QUERY_NAME = 'address-types'

const PAGE_QUERY_NAMES = [
  SECTION_QUERY_NAME,
  ADDRESS_ID_QUERY_NAME,
  FROM_QUERY_NAME,
  RETURN_QUERY_NAME,
  REFERENCE_QUERY_NAME,
  DOCUMENT_ID_QUERY_NAME,
  ADDRESS_CATEGORY_QUERY_NAME,
  MANAGE_TRANSPORTER_ID_QUERY_NAME,
  TRANSPORTER_DESIGN_QUERY_NAME,
  ADDRESS_BOOK_DESIGN_QUERY_NAME,
  ADDRESS_TYPES_DESIGN_QUERY_NAME
]

const requestedValue = (ctx, name) =>
  trimmed(ctx.query[name] ?? (ctx.preview ? ctx.sample?.[name] : undefined))

function pickerSectionOf(ctx) {
  const sectionId = requestedValue(ctx, SECTION_QUERY_NAME)
  const section = addressSectionNamed(sectionId)
  if (section) {
    return { section }
  }
  console.warn('Address section not found, redirected', {
    journeyId: ctx.journey.id,
    pageId: ctx.page.id,
    sectionId
  })
  return { redirect: addressOfPage(ctx.journey, 'roles-and-addresses') }
}

/**
 * The address the page acts on, as `{ entry, isEntry }`, or a redirect to the
 * address book when the query names none the journey can show.
 *
 * @param {object} ctx the hook context
 * @param {object} [options]
 * @param {boolean} [options.mergesAddressTypes] Reads the address book with the address types design: one entry for each group's addresses of one name, address and country.
 */
function addressRecordOf(ctx, { mergesAddressTypes = false } = {}) {
  const addressId = requestedValue(ctx, ADDRESS_ID_QUERY_NAME)
  const found = findViewableAddress(
    ctx.data,
    ctx.page.content.text,
    addressId,
    { mergesAddressTypes }
  )
  if (found) {
    return found
  }
  console.warn('Address not found, redirected', {
    journeyId: ctx.journey.id,
    pageId: ctx.page.id,
    addressId
  })
  return { redirect: addressOfPage(ctx.journey, 'address-book') }
}

module.exports = {
  ADDRESS_BOOK_DESIGN_QUERY_NAME,
  ADDRESS_CATEGORY_QUERY_NAME,
  ADDRESS_ID_QUERY_NAME,
  ADDRESS_TYPES_DESIGN_QUERY_NAME,
  DOCUMENT_ID_QUERY_NAME,
  FROM_QUERY_NAME,
  MANAGE_TRANSPORTER_ID_QUERY_NAME,
  PAGE_QUERY_NAMES,
  REFERENCE_QUERY_NAME,
  RETURN_QUERY_NAME,
  TRANSPORTER_DESIGN_QUERY_NAME,
  addressRecordOf,
  pickerSectionOf,
  requestedValue
}
