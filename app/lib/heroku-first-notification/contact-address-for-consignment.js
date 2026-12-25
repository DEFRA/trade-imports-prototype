const { filled } = require('../converted-heroku/filled-text')
const { addressOfPage } = require('../converted-heroku/journey-pages')
const { errorListOf, refusal } = require('../converted-heroku/page-errors')
const { listedAnswer } = require('../converted-heroku/posted-values')
const { takeBannerName } = require('../converted-heroku/success-banner')
const {
  chooseContactAddress,
  contactAddressItems,
  listedContactAddresses
} = require('../converted-heroku/contact-addresses')

const contactAddressForConsignmentPage = {
  getOnError: true,

  get(ctx, model) {
    const addedName = takeBannerName(ctx.data, 'contactAddressSuccessMessage')
    Object.assign(model, {
      errors: model.errors ?? {},
      errorList: errorListOf(model.errors),
      contactAddressItems: contactAddressItems(
        ctx.data,
        model.values?.contactAddressId ?? ctx.data.contactAddressId
      ),
      addAddressHref: addressOfPage(ctx.journey, 'address-book-lookup', {
        from: 'contact-address'
      }),
      addedMessage: addedName
        ? filled(ctx.page.content.text.addedBanner, { name: addedName })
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
