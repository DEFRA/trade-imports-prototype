const addressWith = (goto, params) =>
  Object.entries(params).reduce(
    (address, [name, value]) =>
      address.replace(`:${name}`, encodeURIComponent(value)),
    goto
  )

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
 * The address of the link of ctx.page whose text is linkText, with each
 * `:name` segment filled from params and the query names and values given.
 */
function linkAddressOf(ctx, linkText, { params = {}, query = {} } = {}) {
  const link = ctx.page.links.find(({ text }) => text === linkText)
  if (!link) {
    throw new Error(`Page ${ctx.page.id} declares no link "${linkText}"`)
  }
  return addressWithQuery(addressWith(link.goto, params), query)
}

module.exports = { addressWithQuery, linkAddressOf }
