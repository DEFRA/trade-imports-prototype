const { storeAddressInSection } = require('./address-sections')
const {
  addressesOfSection
} = require('../converted-heroku/consignment-addresses')
const { filled } = require('../converted-heroku/filled-text')
const { takeBannerName } = require('../converted-heroku/success-banner')
const {
  addressOfPage,
  wordsOfPage
} = require('../converted-heroku/journey-pages')
const { pickerAddressOfSection } = require('./picker-address')
const { pickerSectionOf } = require('./page-subject')
const { listedAnswer } = require('../converted-heroku/posted-values')

const consignmentAddressSelectPage = {
  load(ctx) {
    const { redirect } = pickerSectionOf(ctx)
    return redirect ? { redirect } : undefined
  },

  get(ctx, model) {
    const { section } = pickerSectionOf(ctx)
    const addresses = addressesOfSection(ctx.data, section)
    const rolesWords = wordsOfPage(ctx.journey, 'roles-and-addresses')
    const { heading, hint, hintList } = rolesWords.sections[section.id]
    const pickerAddress = pickerAddressOfSection(ctx.journey, section.id)
    const addedName = takeBannerName(
      ctx.data,
      'consignmentAddressSuccessMessage'
    )
    Object.assign(model, {
      sectionHeading: heading,
      sectionHint: hint,
      sectionHintList: hintList,
      formAction: pickerAddress,
      addAddressHref: addressOfPage(ctx.journey, 'address-book-lookup', {
        from: section.id
      }),
      addedMessage: addedName
        ? filled(ctx.page.content.text.addedBanner, { name: addedName })
        : '',
      addresses: addresses.map((address) => ({
        ...address,
        viewHref: addressOfPage(ctx.journey, 'address-book-view', {
          addressId: address.id,
          return: pickerAddress
        })
      })),
      selectedAddressId: ctx.data[section.addressIdKey] ?? ''
    })
  },

  validate(ctx) {
    const { section } = pickerSectionOf(ctx)
    if (!section) {
      return { ok: true, value: {} }
    }
    const addresses = addressesOfSection(ctx.data, section)
    const addressId = listedAnswer(ctx, {
      field: 'addressId',
      options: addresses.map(({ id }) => ({ value: id }))
    })
    return {
      ok: true,
      value: {
        section,
        address: addresses.find(({ id }) => id === addressId)
      }
    }
  },

  process(ctx, { section, address }) {
    if (address) {
      storeAddressInSection(ctx.data, section.id, address)
    }
    return { redirect: addressOfPage(ctx.journey, 'roles-and-addresses') }
  }
}

module.exports = { consignmentAddressSelectPage }
