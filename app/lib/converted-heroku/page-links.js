const { addressOfPage } = require('./journey-pages')

const fillsSegment = (goto, name) => goto.split('/').includes(`:${name}`)

const addressWith = (goto, params) =>
  Object.entries(params).reduce(
    (address, [name, value]) =>
      address.replace(`:${name}`, encodeURIComponent(value)),
    goto
  )

const paramsFillingNoSegment = (goto, params) =>
  Object.fromEntries(
    Object.entries(params).filter(([name]) => !fillsSegment(goto, name))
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
 * `:name` segment is filled from params, each param that fills no segment
 * is added to the query, and then the query names and values given.
 */
function linkAddressOf(ctx, linkText, { params = {}, query = {} } = {}) {
  const link = ctx.page.links.find(({ text }) => text === linkText)
  if (!link) {
    throw new Error(`Page ${ctx.page.id} declares no link "${linkText}"`)
  }
  const goto = addressOfGoto(ctx.journey, link.goto)
  return addressWithQuery(addressWith(goto, params), {
    ...paramsFillingNoSegment(goto, params),
    ...query
  })
}

/**
 * The address of the Dashboard link ctx.page declares.
 */
const declaredDashboardAddressOf = (ctx) => linkAddressOf(ctx, 'Dashboard')

module.exports = {
  addressWithQuery,
  declaredDashboardAddressOf,
  linkAddressOf
}
