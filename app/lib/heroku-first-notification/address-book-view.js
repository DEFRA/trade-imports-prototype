const { addressOfPage } = require('../converted-heroku/journey-pages')
const {
  ADDRESS_ID_QUERY_NAME,
  RETURN_QUERY_NAME,
  addressRecordOf,
  requestedValue
} = require('./page-subject')

const SUMMARY_FIELDS = [
  { field: 'nameOrOrganisation', optional: false },
  { field: 'addressLine1', optional: false },
  { field: 'addressLine2', optional: true },
  { field: 'townOrCity', optional: false },
  { field: 'county', optional: true },
  { field: 'postcode', optional: false },
  { field: 'country', optional: false },
  { field: 'email', optional: false },
  { field: 'phone', optional: false }
]

const summaryRowsOf = (details, labels) =>
  SUMMARY_FIELDS.filter(
    ({ field, optional }) => !optional || details[field]
  ).map(({ field }) => ({
    key: { text: labels[field] },
    value: { text: details[field] ?? '' }
  }))

function honouredReturnOf(ctx) {
  const requested = requestedValue(ctx, RETURN_QUERY_NAME)
  return requested.startsWith(`${ctx.journey.basePath}/`)
    ? requested
    : undefined
}

const addressBookViewPage = {
  load(ctx) {
    const { redirect } = addressRecordOf(ctx)
    if (redirect) {
      return { redirect }
    }
    const requested = requestedValue(ctx, RETURN_QUERY_NAME)
    if (requested && !honouredReturnOf(ctx)) {
      console.warn('Return outside the journey ignored', {
        journeyId: ctx.journey.id,
        pageId: ctx.page.id,
        addressId: requestedValue(ctx, ADDRESS_ID_QUERY_NAME)
      })
    }
    return undefined
  },

  get(ctx, model) {
    const { journey, page } = ctx
    const words = page.content.text
    const { entry, isEntry } = addressRecordOf(ctx)
    const query = { [ADDRESS_ID_QUERY_NAME]: entry.id }
    Object.assign(model, {
      heading: entry.name,
      summaryRows: summaryRowsOf(entry.details, words.summaryLabels),
      canManage: isEntry,
      editHref: addressOfPage(journey, 'address-book-lookup', query),
      deleteHref: addressOfPage(journey, 'delete-address', query),
      backLink: honouredReturnOf(ctx) ?? addressOfPage(journey, 'address-book')
    })
  }
}

module.exports = { addressBookViewPage }
