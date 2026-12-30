const { addressCategoryOfSection } = require('./address-categories')
const {
  addTypeByChoice,
  addressBookEntries,
  matchesSearch
} = require('./address-book-entries')
const { storeAddressInSection } = require('./address-sections')
const {
  addressesOfSection,
  asConsignmentAddress,
  searchTextOf
} = require('./consignment-addresses')
const { followsAddressTypesDesign } = require('./design-switches')
const { filled } = require('./filled-text')
const { takeBannerName } = require('./success-banner')
const { addressOfPage, wordsOfPage } = require('./journey-pages')
const {
  SECTION_QUERY_NAME,
  pickerAddressOfSection
} = require('./picker-address')
const {
  FROM_QUERY_NAME,
  pickerSectionOf,
  requestedValue
} = require('./page-subject')
const { linkAddressOf } = require('./page-links')
const { listedAnswer } = require('./posted-values')
const { overviewAddressOf, returnToOverview } = require('./save-and-return')

const ALL_TYPES = 'all'
const TYPE_ADDED_BANNER_KEY = 'addressTypeAddedBanner'

function sectionAddAddressOf(journey, section) {
  const { category } = addressCategoryOfSection(section)
  return addressOfPage(
    journey,
    category.findsByPostcode ? 'find-address' : 'consignment-add-address',
    { [SECTION_QUERY_NAME]: section.id }
  )
}

function addAddressHrefOf(ctx, section, addAddressThrough) {
  const query = { [FROM_QUERY_NAME]: section.id }
  const hrefByAddAddressThrough = {
    'address-book': () =>
      addressOfPage(ctx.journey, 'address-book-lookup', query),
    'section-pages': () => sectionAddAddressOf(ctx.journey, section),
    'declared-link': () =>
      linkAddressOf(ctx, ctx.page.content.text.addAddress, { query })
  }
  return hrefByAddAddressThrough[addAddressThrough]()
}

function typedAddressOf(entry, { sectionUse, addressTypeLabels }) {
  const address = asConsignmentAddress(entry)
  const typeLabels = entry.types.map((type) => addressTypeLabels[type])
  return {
    ...address,
    typeLabels,
    hasSectionType: entry.types.includes(sectionUse),
    searchText: [searchTextOf(address), ...typeLabels].join(' ').toLowerCase()
  }
}

function typedAddressesOfSection(ctx, section) {
  const words = ctx.page.content.text
  const { category, sectionUse } = addressCategoryOfSection(section)
  return addressBookEntries(ctx.data, words, { mergesAddressTypes: true })
    .filter((entry) => entry.types.some((type) => category.uses.includes(type)))
    .map((entry) =>
      typedAddressOf(entry, {
        sectionUse,
        addressTypeLabels: words.addressTypeLabels
      })
    )
}

function appliedTypeOf(ctx, section) {
  const { category, sectionUse } = addressCategoryOfSection(section)
  const requested = requestedValue(ctx, 'type')
  return requested === ALL_TYPES || category.uses.includes(requested)
    ? requested
    : sectionUse
}

function typeFilterItemsOf(words, section, appliedType) {
  const { category } = addressCategoryOfSection(section)
  return [
    {
      value: ALL_TYPES,
      text: words.allTypes,
      selected: appliedType === ALL_TYPES
    },
    ...category.uses.map((use) => ({
      value: use,
      text: words.addressTypeLabels[use],
      selected: use === appliedType
    }))
  ]
}

function introParagraphsOf(ctx, section) {
  const intro = ctx.page.content.text.addressTypesDesign.intros[section.id]
  if (Array.isArray(intro)) {
    return intro
  }
  return ctx.data.notificationType === 'germinal-products'
    ? intro['germinal-products']
    : intro['live-animals']
}

function addressTypesModelOf(ctx, section) {
  const words = ctx.page.content.text
  const appliedType = appliedTypeOf(ctx, section)
  const searchText = requestedValue(ctx, 'search')
  const addresses = typedAddressesOfSection(ctx, section).map((address) => {
    const excludedByType =
      appliedType !== ALL_TYPES && !address.types.includes(appliedType)
    return {
      ...address,
      excludedByType,
      hidden: excludedByType || !matchesSearch(address, searchText)
    }
  })
  return {
    addresses,
    resultCounts: {
      visible: addresses.filter(({ hidden }) => !hidden).length,
      total: addresses.filter(({ excludedByType }) => !excludedByType).length
    },
    showsAddressTypesDesign: true,
    addressTypesFilter: {
      appliedType,
      searchText,
      typeFilterItems: typeFilterItemsOf(words, section, appliedType),
      sectionQuery: { name: SECTION_QUERY_NAME, value: section.id },
      introParagraphs: introParagraphsOf(ctx, section)
    }
  }
}

function defaultModelOf(ctx, section) {
  const addresses = addressesOfSection(ctx.data, section)
  return {
    addresses,
    resultCounts: { visible: addresses.length, total: addresses.length }
  }
}

function addSectionTypeByChoice(ctx, section, address) {
  const { sectionUse } = addressCategoryOfSection(section)
  addTypeByChoice(ctx.data, address.id, sectionUse)
  ctx.data[TYPE_ADDED_BANNER_KEY] = {
    name: address.name,
    sectionId: section.id
  }
  console.info('Address type added to an address by choosing it', {
    journeyId: ctx.journey.id,
    pageId: ctx.page.id,
    sectionId: section.id,
    addressId: address.id,
    notificationReference: ctx.data.notificationReference ?? null
  })
}

/**
 * The consignment address picker's hooks.
 * @param {object} [options]
 * @param {'address-book'|'section-pages'|'declared-link'} [options.addAddressThrough] What Add a new address opens, with the section: 'address-book' (the default) the address book's add details, 'section-pages' the section's own find address or add address page, and 'declared-link' the address the page declares under its `addAddress` words.
 * @param {boolean} [options.addButtonBesideHeading] Puts Add a new address beside the page heading.
 * @param {boolean} [options.offersSaveAndReturn] Whether the page offers to save and return to the notification overview, or cancel to it, beside Save and continue.
 * @param {boolean} [options.offersAddressDesigns] Follows the session's address types design: with it on, the page lists the address book entries of the section's category with their types, filtered by `?type=` (the section's own type unless `all` or another type of the category is asked for), shows the page file's `addressTypesDesign` intro, and adds the section's type to a chosen address that lacks it.
 * @param {boolean} [options.largeType] Sets the page in its large type: a larger caption, heading and search label, with more space between its parts, and a smaller heading while the page follows the address types design.
 */
const consignmentAddressSelectPageOf = ({
  addAddressThrough = 'address-book',
  addButtonBesideHeading = false,
  offersSaveAndReturn = false,
  offersAddressDesigns = false,
  largeType = false
} = {}) => {
  const listedAddressesOf = (ctx, section) =>
    followsAddressTypesDesign(ctx.data, { offersAddressDesigns })
      ? typedAddressesOfSection(ctx, section)
      : addressesOfSection(ctx.data, section)

  return {
    load(ctx) {
      const { redirect } = pickerSectionOf(ctx)
      return redirect ? { redirect } : undefined
    },

    get(ctx, model) {
      const { section } = pickerSectionOf(ctx)
      const rolesWords = wordsOfPage(ctx.journey, 'roles-and-addresses')
      const { heading, hint, hintList } = rolesWords.sections[section.id]
      const pickerWords = ctx.page.content.text
      const pickerAddress = pickerAddressOfSection(ctx.journey, section.id)
      const addedName = takeBannerName(
        ctx.data,
        'consignmentAddressSuccessMessage'
      )
      const followsAddressTypes = followsAddressTypesDesign(ctx.data, {
        offersAddressDesigns
      })
      const listModel = followsAddressTypes
        ? addressTypesModelOf(ctx, section)
        : defaultModelOf(ctx, section)
      Object.assign(model, listModel, {
        sectionHeading: heading,
        sectionHint: hint,
        sectionHintList: hintList,
        sectionWarning: pickerWords.sectionWarnings?.[section.id],
        addButtonBesideHeading,
        largeType,
        overviewAddress: offersSaveAndReturn
          ? overviewAddressOf(ctx)
          : undefined,
        formAction: pickerAddress,
        addAddressHref: addAddressHrefOf(ctx, section, addAddressThrough),
        addedMessage: addedName
          ? filled(pickerWords.addedBanner, { name: addedName })
          : '',
        addresses: listModel.addresses.map((address) => ({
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
      const addresses = listedAddressesOf(ctx, section)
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
      const followsAddressTypes = followsAddressTypesDesign(ctx.data, {
        offersAddressDesigns
      })
      if (address && followsAddressTypes && !address.hasSectionType) {
        addSectionTypeByChoice(ctx, section, address)
      }
      if (address) {
        storeAddressInSection(ctx.data, section.id, address)
      }
      return (
        (offersSaveAndReturn && returnToOverview(ctx)) || {
          redirect: addressOfPage(ctx.journey, 'roles-and-addresses')
        }
      )
    }
  }
}

module.exports = { TYPE_ADDED_BANNER_KEY, consignmentAddressSelectPageOf }
