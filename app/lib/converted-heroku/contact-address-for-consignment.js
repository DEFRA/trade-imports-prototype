const { filled } = require('./filled-text')
const { errorListOf, refusal } = require('./page-errors')
const { FROM_QUERY_NAME } = require('./page-subject')
const { linkAddressOf } = require('./page-links')
const { listedAnswer } = require('./posted-values')
const { takeBannerName } = require('./success-banner')
const {
  chooseContactAddress,
  contactAddressItems,
  listedContactAddresses
} = require('./contact-addresses')

const contactAddressForConsignmentPage = {
  getOnError: true,

  get(ctx, model) {
    const words = ctx.page.content.text
    const addedName = takeBannerName(ctx.data, 'contactAddressSuccessMessage')
    Object.assign(model, {
      errors: model.errors ?? {},
      errorList: errorListOf(model.errors),
      contactAddressItems: contactAddressItems(
        ctx.data,
        model.values?.contactAddressId ?? ctx.data.contactAddressId
      ),
      addAddressHref: linkAddressOf(ctx, words.addBranchAddress, {
        query: { [FROM_QUERY_NAME]: 'contact-address' }
      }),
      addedMessage: addedName
        ? filled(words.addedBanner, { name: addedName })
        : ''
    })
  },

  validate(ctx) {
    const contactAddressId = listedAnswer(ctx, {
      field: 'contactAddressId',
      options: listedContactAddresses(ctx.data).map(({ id }) => ({ value: id }))
    })
    if (contactAddressId) {
      return { ok: true, value: { contactAddressId } }
    }
    return refusal({
      values: {},
      errors: {
        contactAddressId: {
          text: ctx.page.content.text.errors.contactAddress,
          href: '#contact-address'
        }
      }
    })
  },

  process(ctx, { contactAddressId }) {
    chooseContactAddress(ctx.data, contactAddressId)
  }
}

module.exports = { contactAddressForConsignmentPage }
