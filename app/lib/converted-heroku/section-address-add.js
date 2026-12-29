const { addEntry, recordOfManualAddress } = require('./address-book-entries')
const {
  addressCategoryOfSection,
  usesInConsignmentOrder
} = require('./address-categories')
const { storeEnteredAddressInSection } = require('./address-sections')
const { listedAnswers } = require('./posted-values')

/**
 * An address being added for an address section: the section, the use of
 * its category that the section's own address type is, whether its category
 * is found by postcode, and the other uses offered, which are the category's
 * uses in consignment order less the section's use.
 * @param {{ id: string, types: string[] }} section
 * @returns {{ section: object, sectionUse: string, findsByPostcode: boolean, otherUses: string[] }}
 */
function addingForSection(section) {
  const { category, sectionUse } = addressCategoryOfSection(section)
  return {
    section,
    sectionUse,
    findsByPostcode: category.findsByPostcode,
    otherUses: usesInConsignmentOrder(category).filter(
      (use) => use !== sectionUse
    )
  }
}

/**
 * The other uses posted in `addressUses` that the adding offers, none
 * required.
 * @param {object} ctx
 * @param {{ otherUses: string[] }} adding
 * @returns {string[]}
 */
const postedOtherUses = (ctx, { otherUses }) =>
  listedAnswers(ctx, { field: 'addressUses', listed: otherUses })

/**
 * The checkbox items of the other uses the adding offers, labelled from the
 * words' `uses.options`, those given checked.
 * @param {{ uses: { options: object } }} words
 * @param {{ otherUses: string[] }} adding
 * @param {string[]} checkedUses
 * @returns {{ value: string, text: string, checked: boolean }[]}
 */
const otherUseItemsOf = (words, { otherUses }, checkedUses) =>
  otherUses.map((use) => ({
    value: use,
    text: words.uses.options[use],
    checked: checkedUses.includes(use)
  }))

/**
 * Whether the posted save chooses the added address for the section: every
 * action but `return` does.
 * @param {object} ctx
 * @returns {boolean}
 */
const isChosenForSection = (ctx) => ctx.body.action !== 'return'

/**
 * Adds the address to the address book with the section's use and the other
 * uses given, clears the found address, sets the consignment address success
 * message to the added name and, when chosen for the section, stores it in the section.
 * @param {object} ctx
 * @param {object} added
 * @param {{ section: { id: string }, sectionUse: string }} added.adding
 * @param {object} added.manualAddress
 * @param {string[]} added.uses
 * @param {boolean} added.chosenForSection
 * @param {boolean} [added.placeOnOneLine] Records the town, county and postcode on one address line.
 */
function saveAddressForSection(
  ctx,
  { adding, manualAddress, uses, chosenForSection, placeOnOneLine }
) {
  const { data, journey, page } = ctx
  const record = recordOfManualAddress({
    id: `added-address-${Date.now()}`,
    types: [adding.sectionUse, ...uses],
    manualAddress,
    placeOnOneLine
  })
  addEntry(data, record)
  data.foundAddress = null
  console.info('Address added for a section', {
    journeyId: journey.id,
    pageId: page.id,
    sectionId: adding.section.id,
    addressId: record.id,
    notificationReference: data.notificationReference ?? null,
    chosenForSection
  })
  data.consignmentAddressSuccessMessage = record.name
  if (chosenForSection) {
    storeEnteredAddressInSection(data, adding.section.id, {
      id: record.id,
      manualAddress
    })
  }
}

module.exports = {
  addingForSection,
  isChosenForSection,
  otherUseItemsOf,
  postedOtherUses,
  saveAddressForSection
}
