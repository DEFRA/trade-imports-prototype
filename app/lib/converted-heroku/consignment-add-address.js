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
const { followsAddressTypesDesign } = require('./design-switches')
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

const manualFieldWordsOf = (words, { followsAddressTypes }) =>
  followsAddressTypes
    ? words.addressTypesDesignManualFields
    : words.manualFields

const startingManualAddress = (
  ctx,
  { section, findsByPostcode },
  manualFieldWords
) => ({
  ...emptyManualAddress(),
  ...(manualFieldWords.selectCountry && !findsByPostcode
    ? { country: '' }
    : {}),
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

function manualAddressFieldsOf(fieldWords, manualAddress) {
  return {
    addressFieldWords: fieldWords,
    omitsCounty: !fieldWords.county,
    countryItems: fieldWords.selectCountry
      ? [
          {
            value: '',
            text: fieldWords.selectCountry,
            selected: !manualAddress.country
          },
          ...countryItemsOf(manualAddress.country)
        ]
      : countryItemsOf(manualAddress.country)
  }
}

function addressFieldsOf(words, adding, { manualAddress, manualFieldWords }) {
  if (adding.findsByPostcode) {
    return {
      addressFieldWords: words.foundAddressFields,
      omitsCounty: true,
      countryItems: homeCountryItems()
    }
  }
  return manualAddressFieldsOf(manualFieldWords, manualAddress)
}

function postedAddressOf(ctx, adding) {
  const posted = postedManualAddress(ctx.body)
  return adding.findsByPostcode ? { ...posted, country: HOME_COUNTRY } : posted
}

/**
 * The consignment add address page's hooks.
 * @param {object} [options]
 * @param {boolean} [options.offersAddressDesigns] Follows the session's address types design: with it on, the page asks for an address not found by postcode in the page file's `addressTypesDesignManualFields` words, with no county and no country chosen to start with, offers no other uses, says in the page file's `uses.savedAs` words the type the address is saved as, and saves it with the section's type only.
 */
const consignmentAddAddressPageOf = ({ offersAddressDesigns = false } = {}) => {
  return {
    getOnError: true,

    load(ctx) {
      const { redirect } = sectionAddingOf(ctx)
      return redirect ? { redirect } : undefined
    },

    get(ctx, model) {
      const words = ctx.page.content.text
      const { adding } = sectionAddingOf(ctx)
      const errors = model.errors ?? {}
      const followsAddressTypes = followsAddressTypesDesign(ctx.data, {
        offersAddressDesigns
      })
      const manualFieldWords = manualFieldWordsOf(words, {
        followsAddressTypes
      })
      const manualAddress =
        model.values?.manualAddress ??
        startingManualAddress(ctx, adding, manualFieldWords)
      Object.assign(model, {
        errors,
        errorList: errorListOf(errors),
        heading: words.headings[adding.section.id],
        usesHint: words.uses.hints[adding.section.id],
        manualAddress,
        ...addressFieldsOf(words, adding, {
          manualAddress,
          manualFieldWords
        }),
        useItems: followsAddressTypes
          ? []
          : useItemsOf(words, adding, model.values?.uses ?? []),
        savedAsText: followsAddressTypes
          ? words.uses.savedAs[adding.section.id]
          : undefined,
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
      const uses = followsAddressTypesDesign(ctx.data, { offersAddressDesigns })
        ? []
        : postedUses(ctx, adding)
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
}

module.exports = { consignmentAddAddressPageOf }
