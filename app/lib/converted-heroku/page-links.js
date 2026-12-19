const { addressOfPage } = require('./journey-pages')

const addressWith = (goto, params) =>
  Object.entries(params).reduce(
    (address, [name, value]) =>
      address.replace(`:${name}`, encodeURIComponent(value)),
    goto
  )

const addressOfGoto = (journey, goto) =>
  goto.startsWith('/') ? goto : addressOfPage(journey, goto)

/**
 * The address with the query names given, leaving out each name whose value
 * is empty.
 */
function addressWithQuery(address, query) {
  const queryString = new URLSearchParams(
    Object.entries(query).filter(([, value]) => value)
  ).toString()
  return queryString ? `${address}?${queryString}` : address
}

/**
 * The address of the link of ctx.page whose text is linkText: a page id
 * opens that page of ctx.journey, an absolute address opens itself. Each
 * `:name` segment is filled from params, and the query names and values
 * given are added.
 */
function linkAddressOf(ctx, linkText, { params = {}, query = {} } = {}) {
  const link = ctx.page.links.find(({ text }) => text === linkText)
  if (!link) {
    throw new Error(`Page ${ctx.page.id} declares no link "${linkText}"`)
  }
  return addressWithQuery(
    addressWith(addressOfGoto(ctx.journey, link.goto), params),
    query
  )
}

module.exports = { addressWithQuery, linkAddressOf }
