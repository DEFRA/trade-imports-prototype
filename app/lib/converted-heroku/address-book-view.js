const { escapeHtml } = require('../journey-engine/markdown')
const { usesOfTypes } = require('./address-categories')
const { addressOfPage } = require('./journey-pages')
const {
  ADDRESS_ID_QUERY_NAME,
  RETURN_QUERY_NAME,
  addressRecordOf,
  requestedValue
} = require('./page-subject')
const { addressReadOptionsFor } = require('./design-switches')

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

const detailRowsOf = (details, labels) =>
  SUMMARY_FIELDS.filter(
    ({ field, optional }) => !optional || details[field]
  ).map(({ field }) => ({
    key: { text: labels[field] },
    value: { text: details[field] ?? '' }
  }))

function summaryRowsOf(entry, words, { showsUses }) {
  const detailRows = detailRowsOf(entry.details, words.summaryLabels)
  const useLabels = showsUses
    ? usesOfTypes(entry.types)
        .map((use) => words.useLabels[use])
        .filter(Boolean)
    : []
  return useLabels.length
    ? [
        ...detailRows,
        {
          key: { text: words.usesLabel },
          value: { html: useLabels.map(escapeHtml).join('<br>') }
        }
      ]
    : detailRows
}

function honouredReturnOf(ctx) {
  const requested = requestedValue(ctx, RETURN_QUERY_NAME)
  return requested.startsWith(`${ctx.journey.basePath}/`)
    ? requested
    : undefined
}

/**
 * The address view page's hooks.
 * @param {object} [options]
 * @param {boolean} [options.showsUses] Whether an address book entry's details end with what the address can be used for.
 * @param {boolean} [options.offersAddressDesigns] Follows the session's address types design: with it on, the page shows the entry the design merges, with all its types.
 */
const addressBookViewPageOf = ({
  showsUses = false,
  offersAddressDesigns = false
} = {}) => {
  return {
    load(ctx) {
      const { redirect } = addressRecordOf(
        ctx,
        addressReadOptionsFor(ctx.data, { offersAddressDesigns })
      )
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
      const { entry, isEntry } = addressRecordOf(
        ctx,
        addressReadOptionsFor(ctx.data, { offersAddressDesigns })
      )
      const query = { [ADDRESS_ID_QUERY_NAME]: entry.id }
      Object.assign(model, {
        heading: entry.name,
        summaryRows: summaryRowsOf(entry, words, {
          showsUses: showsUses && isEntry
        }),
        canManage: isEntry,
        editHref: addressOfPage(journey, 'address-book-lookup', query),
        deleteHref: addressOfPage(journey, 'delete-address', query),
        backLink:
          honouredReturnOf(ctx) ?? addressOfPage(journey, 'address-book')
      })
    }
  }
}

module.exports = { addressBookViewPageOf }
