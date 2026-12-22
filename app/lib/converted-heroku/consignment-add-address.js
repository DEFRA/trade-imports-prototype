const { addEntry, recordOfManualAddress } = require('./address-book-entries')
const {
  emptyManualAddress,
  manualAddressErrors,
  postedManualAddress
} = require('./address-book-manual-address')
const {
  addressCategoryOfSection,
  usesInConsignmentOrder
} = require('./address-categories')
const {
  HOME_COUNTRY,
  countryItemsOf,
  homeCountryItems
} = require('./address-fields')
const { storeEnteredAddressInSection } = require('./address-sections')
const { foundAddressFor } = require('./find-address')
const { addressOfPage } = require('./journey-pages')
const { errorListOf, refusal } = require('./page-errors')
const { pickerSectionOf } = require('./page-subject')
const {
  SECTION_QUERY_NAME,
  pickerAddressOfSection
} = require('./picker-address')
const { listedAnswers } = require('./posted-values')

function addingOf(section) {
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

function sectionAddingOf(ctx) {
  const { section, redirect } = pickerSectionOf(ctx)
  return redirect ? { redirect } : { adding: addingOf(section) }
}

const startingManualAddress = (ctx, { section }) => ({
  ...emptyManualAddress(),
  ...foundAddressFor(ctx.data, section.id)
})

const postedUses = (ctx, { otherUses }) =>
  listedAnswers(ctx, { field: 'addressUses', listed: otherUses })

const useItemsOf = (words, { otherUses }, checkedUses) =>
  otherUses.map((use) => ({
    value: use,
    text: words.uses.options[use],
    checked: checkedUses.includes(use)
  }))

const sectionQueryOf = ({ section }) => ({ [SECTION_QUERY_NAME]: section.id })

function backHrefOf(journey, adding) {
  return adding.findsByPostcode
    ? addressOfPage(journey, 'find-address', sectionQueryOf(adding))
    : pickerAddressOfSection(journey, adding.section.id)
}

function postedAddressOf(ctx, adding) {
  const posted = postedManualAddress(ctx.body)
  return adding.findsByPostcode ? { ...posted, country: HOME_COUNTRY } : posted
}

const consignmentAddAddressPage = {
  getOnError: true,

  load(ctx) {
    const { redirect } = sectionAddingOf(ctx)
    return redirect ? { redirect } : undefined
  },

  get(ctx, model) {
    const words = ctx.page.content.text
    const { adding } = sectionAddingOf(ctx)
    const errors = model.errors ?? {}
    const manualAddress =
      model.values?.manualAddress ?? startingManualAddress(ctx, adding)
    Object.assign(model, {
      errors,
      errorList: errorListOf(errors),
      heading: words.headings[adding.section.id],
      usesHint: words.uses.hints[adding.section.id],
      manualAddress,
      findsByPostcode: adding.findsByPostcode,
      countryItems: adding.findsByPostcode
        ? homeCountryItems()
        : countryItemsOf(manualAddress.country),
      useItems: useItemsOf(words, adding, model.values?.uses ?? []),
      formAction: addressOfPage(
        ctx.journey,
        ctx.page.id,
        sectionQueryOf(adding)
      ),
      backLink: backHrefOf(ctx.journey, adding),
      cancelHref: addressOfPage(ctx.journey, 'notification-hub')
    })
  },

  validate(ctx) {
    const { adding, redirect } = sectionAddingOf(ctx)
    if (redirect) {
      return { ok: true, value: { redirect } }
    }
    const manualAddress = postedAddressOf(ctx, adding)
    const uses = postedUses(ctx, adding)
    const errors = manualAddressErrors(manualAddress, ctx.page.content.text)
    if (Object.keys(errors).length) {
      return refusal({ errors, values: { manualAddress, uses } })
    }
    return {
      ok: true,
      value: {
        adding,
        manualAddress,
        uses,
        chosenForSection: ctx.body.action !== 'return'
      }
    }
  },

  process(ctx, { redirect, adding, manualAddress, uses, chosenForSection }) {
    if (redirect) {
      return { redirect }
    }
    const { data, journey, page } = ctx
    const record = recordOfManualAddress({
      id: `added-address-${Date.now()}`,
      types: [adding.sectionUse, ...uses],
      manualAddress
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
      return { redirect: addressOfPage(journey, 'roles-and-addresses') }
    }
    return { redirect: pickerAddressOfSection(journey, adding.section.id) }
  }
}

module.exports = { consignmentAddAddressPage }
