const { deleteEntry } = require('./address-book-entries')
const { filled } = require('./filled-text')
const { addressOfPage } = require('./journey-pages')
const { ADDRESS_ID_QUERY_NAME, addressRecordOf } = require('./page-subject')
const { addressReadOptionsFor } = require('./design-switches')

const viewAddressOf = (ctx, entry) =>
  addressOfPage(ctx.journey, 'address-book-view', {
    [ADDRESS_ID_QUERY_NAME]: entry.id
  })

function refuseDeletingNonEntry(ctx, entry) {
  console.info(
    'Delete refused for an address that is not an entry, redirected to its view',
    {
      journeyId: ctx.journey.id,
      pageId: ctx.page.id,
      addressId: entry.id
    }
  )
  return { redirect: viewAddressOf(ctx, entry) }
}

function deletableAddressOf(ctx, readOptions) {
  const { redirect, entry, isEntry } = addressRecordOf(ctx, readOptions)
  if (redirect) {
    return { redirect }
  }
  return isEntry ? { entry } : refuseDeletingNonEntry(ctx, entry)
}

function addressLinesOf(entry) {
  const lines = [entry.name, ...entry.addressLines, entry.country]
    .map((line) => (line ?? '').trim())
    .filter(Boolean)
  return lines.filter(
    (line, index) =>
      lines.findIndex(
        (earlier) => earlier.toLowerCase() === line.toLowerCase()
      ) === index
  )
}

/**
 * The delete address page's hooks.
 * @param {object} [options]
 * @param {boolean} [options.summarisesAddress] Whether the page shows the address it deletes, line by line.
 * @param {boolean} [options.offersAddressDesigns] Follows the session's address types design: with it on, the page names, summarises and deletes the entry the design merges, by the id it keeps.
 */
const deleteAddressPageOf = ({
  summarisesAddress = false,
  offersAddressDesigns = false
} = {}) => {
  return {
    load(ctx) {
      const { redirect } = deletableAddressOf(
        ctx,
        addressReadOptionsFor(ctx.data, { offersAddressDesigns })
      )
      return redirect ? { redirect } : undefined
    },

    get(ctx, model) {
      const { entry } = addressRecordOf(
        ctx,
        addressReadOptionsFor(ctx.data, { offersAddressDesigns })
      )
      const words = ctx.page.content.text
      Object.assign(model, {
        heading: filled(words.heading, { name: entry.name }),
        summaryRows: summarisesAddress
          ? [
              {
                key: { text: words.addressLabel },
                lines: addressLinesOf(entry)
              }
            ]
          : [],
        deleteAction: addressOfPage(ctx.journey, 'delete-address', {
          [ADDRESS_ID_QUERY_NAME]: entry.id
        }),
        backLink: viewAddressOf(ctx, entry)
      })
    },

    validate(ctx) {
      return {
        ok: true,
        value: deletableAddressOf(
          ctx,
          addressReadOptionsFor(ctx.data, { offersAddressDesigns })
        )
      }
    },

    process(ctx, { redirect, entry }) {
      if (redirect) {
        return { redirect }
      }
      deleteEntry(ctx.data, entry.id)
      ctx.data.addressBookSuccessMessage = { kind: 'deleted', name: entry.name }
      console.info('Address deleted from the address book', {
        journeyId: ctx.journey.id,
        pageId: ctx.page.id,
        addressId: entry.id
      })
      return { redirect: addressOfPage(ctx.journey, 'address-book') }
    }
  }
}

module.exports = { deleteAddressPageOf }
