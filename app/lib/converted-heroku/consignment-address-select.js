const { addressCategoryOfSection } = require('./address-categories')
const { storeAddressInSection } = require('./address-sections')
const { addressesOfSection } = require('./consignment-addresses')
const { filled } = require('./filled-text')
const { takeBannerName } = require('./success-banner')
const { addressOfPage, wordsOfPage } = require('./journey-pages')
const {
  SECTION_QUERY_NAME,
  pickerAddressOfSection
} = require('./picker-address')
const { FROM_QUERY_NAME, pickerSectionOf } = require('./page-subject')
const { linkAddressOf } = require('./page-links')
const { listedAnswer } = require('./posted-values')
const { overviewAddressOf, returnToOverview } = require('./save-and-return')

function sectionAddAddressOf(journey, section) {
  const { category } = addressCategoryOfSection(section)
  return addressOfPage(
    journey,
    category.findsByPostcode ? 'find-address' : 'consignment-add-address',
    { [SECTION_QUERY_NAME]: section.id }
  )
}

/**
 * The consignment address picker's hooks.
 * @param {object} [options]
 * @param {boolean} [options.addsThroughSectionPages] Whether Add a new address opens the section's own find address or add address page, rather than the address book's add details.
 * @param {boolean} [options.addButtonBesideHeading] Puts Add a new address beside the page heading.
 * @param {boolean} [options.offersSaveAndReturn] Whether the page offers to save and return to the notification overview, or cancel to it, beside Save and continue.
 */
const consignmentAddressSelectPageOf = ({
  addsThroughSectionPages = false,
  addButtonBesideHeading = false,
  offersSaveAndReturn = false
} = {}) => ({
  load(ctx) {
    const { redirect } = pickerSectionOf(ctx)
    return redirect ? { redirect } : undefined
  },

  get(ctx, model) {
    const { section } = pickerSectionOf(ctx)
    const addresses = addressesOfSection(ctx.data, section)
    const rolesWords = wordsOfPage(ctx.journey, 'roles-and-addresses')
    const { heading, hint, hintList } = rolesWords.sections[section.id]
    const pickerWords = ctx.page.content.text
    const pickerAddress = pickerAddressOfSection(ctx.journey, section.id)
    const addedName = takeBannerName(
      ctx.data,
      'consignmentAddressSuccessMessage'
    )
    Object.assign(model, {
      sectionHeading: heading,
      sectionHint: hint,
      sectionHintList: hintList,
      sectionWarning: pickerWords.sectionWarnings?.[section.id],
      addButtonBesideHeading,
      overviewAddress: offersSaveAndReturn ? overviewAddressOf(ctx) : undefined,
      formAction: pickerAddress,
      addAddressHref: addsThroughSectionPages
        ? sectionAddAddressOf(ctx.journey, section)
        : addressOfPage(ctx.journey, 'address-book-lookup', {
            [FROM_QUERY_NAME]: section.id
          }),
      addedMessage: addedName
        ? filled(pickerWords.addedBanner, { name: addedName })
        : '',
      addresses: addresses.map((address) => ({
        ...address,
        viewHref: linkAddressOf(ctx, 'View', {
          params: { addressId: address.id },
          query: { return: pickerAddress }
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
    return (
      (offersSaveAndReturn && returnToOverview(ctx)) || {
        redirect: addressOfPage(ctx.journey, 'roles-and-addresses')
      }
    )
  }
})

module.exports = { consignmentAddressSelectPageOf }
