const { deleteEntry } = require('../converted-heroku/address-book-entries')
const { filled } = require('../converted-heroku/filled-text')
const { addressOfPage } = require('../converted-heroku/journey-pages')
const { ADDRESS_ID_QUERY_NAME, addressRecordOf } = require('./page-subject')

const viewAddressOf = (ctx, entry) =>
  addressOfPage(ctx.journey, 'address-book-view', {
    [ADDRESS_ID_QUERY_NAME]: entry.id
  })

const deleteAddressPage = {
  load(ctx) {
    const { redirect, entry, isEntry } = addressRecordOf(ctx)
    if (redirect) {
      return { redirect }
    }
    return isEntry ? undefined : { redirect: viewAddressOf(ctx, entry) }
  },

  get(ctx, model) {
    const { entry } = addressRecordOf(ctx)
    Object.assign(model, {
      heading: filled(ctx.page.content.text.heading, { name: entry.name }),
      deleteAction: addressOfPage(ctx.journey, 'delete-address', {
        [ADDRESS_ID_QUERY_NAME]: entry.id
      }),
      backLink: viewAddressOf(ctx, entry)
    })
  },

  validate(ctx) {
    const { redirect, entry, isEntry } = addressRecordOf(ctx)
    return redirect || !isEntry
      ? { ok: true, value: { redirect: redirect ?? viewAddressOf(ctx, entry) } }
      : { ok: true, value: { entry } }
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

module.exports = { deleteAddressPage }
