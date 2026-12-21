const { deleteEntry } = require('./address-book-entries')
const { filled } = require('./filled-text')
const { addressOfPage } = require('./journey-pages')
const { ADDRESS_ID_QUERY_NAME, addressRecordOf } = require('./page-subject')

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

function deletableAddressOf(ctx) {
  const { redirect, entry, isEntry } = addressRecordOf(ctx)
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
 */
const deleteAddressPageOf = ({ summarisesAddress = false } = {}) => ({
  load(ctx) {
    const { redirect } = deletableAddressOf(ctx)
    return redirect ? { redirect } : undefined
  },

  get(ctx, model) {
    const { entry } = addressRecordOf(ctx)
    const words = ctx.page.content.text
    Object.assign(model, {
      heading: filled(words.heading, { name: entry.name }),
      summaryRows: summarisesAddress
        ? [{ key: { text: words.addressLabel }, lines: addressLinesOf(entry) }]
        : [],
      deleteAction: addressOfPage(ctx.journey, 'delete-address', {
        [ADDRESS_ID_QUERY_NAME]: entry.id
      }),
      backLink: viewAddressOf(ctx, entry)
    })
  },

  validate(ctx) {
    return { ok: true, value: deletableAddressOf(ctx) }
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
})

module.exports = { deleteAddressPageOf }
