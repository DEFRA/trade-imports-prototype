const {
  addEntry,
  changeEntry,
  recordOfManualAddress
} = require('./address-book-entries')
const { countryItemsOf, homeCountryItems } = require('./address-fields')
const {
  emptyManualAddress,
  manualAddressErrors,
  postedManualAddress
} = require('./address-book-manual-address')
const {
  addressCategoryNamed,
  changeableUsesOfTypes,
  usesOfTypes
} = require('./address-categories')
const { searchOptions } = require('./address-search')
const { addressSectionNamed } = require('./address-sections')
const { chooseContactAddress } = require('./contact-addresses')
const { filled } = require('./filled-text')
const { foundAddressFor } = require('./find-address')
const { addressOfPage } = require('./journey-pages')
const { errorListOf, refusal } = require('./page-errors')
const {
  ADDRESS_CATEGORY_QUERY_NAME,
  ADDRESS_ID_QUERY_NAME,
  FROM_QUERY_NAME,
  addressRecordOf,
  requestedValue
} = require('./page-subject')
const { pickerAddressOfSection } = require('./picker-address')
const { checkedValuesOf } = require('./posted-values')
const { PRESELECTED_USE_KEY } = require('./address-book-add')
const { addressReadOptionsFor } = require('./design-switches')
const {
  addingForSection,
  isChosenForSection,
  otherUseItemsOf,
  postedOtherUses,
  saveAddressForSection
} = require('./section-address-add')
const { sentenceCasedName } = require('./success-banner')

const isChangeMode = (ctx) =>
  Boolean(requestedValue(ctx, ADDRESS_ID_QUERY_NAME))

function returnOf(ctx, { asksForContactAddress }) {
  const from = requestedValue(ctx, FROM_QUERY_NAME)
  if (asksForContactAddress && from === 'contact-address') {
    return { kind: 'contact', from, type: 'branch-address' }
  }
  const section = addressSectionNamed(from)
  if (section) {
    return { kind: 'section', from, adding: addingForSection(section) }
  }
  return { kind: 'none', from }
}

const addsAsBuiltForSection = (ctx, returnTarget, { asBuilt }) =>
  asBuilt && !isChangeMode(ctx) && returnTarget.kind === 'section'

function warnOfUnknownReturn(ctx, { kind, from }) {
  if (kind === 'none' && from) {
    console.warn('Address return not recognised, treated as none', {
      journeyId: ctx.journey.id,
      pageId: ctx.page.id,
      from
    })
  }
}

const addressTypeOf = (ctx, returnTarget) =>
  returnTarget.type ?? ctx.data.addressBookAddressType

const chosenCategoryOf = (ctx) =>
  isChangeMode(ctx)
    ? undefined
    : addressCategoryNamed(ctx.data.addressBookAddressCategory)

const fieldsCategoryOf = (ctx, { asBuilt }) =>
  asBuilt ? undefined : chosenCategoryOf(ctx)

function startingManualAddress(ctx, fieldsCategory) {
  return {
    ...emptyManualAddress(),
    ...(fieldsCategory && !fieldsCategory.findsByPostcode && { country: '' }),
    ...foundAddressFor(ctx.data, 'address-book')
  }
}

function offeredUsesOf(ctx, { changesUses, mergesAddressTypes, returnTarget }) {
  if (!isChangeMode(ctx)) {
    return returnTarget.kind === 'section'
      ? []
      : (chosenCategoryOf(ctx)?.uses ?? [])
  }
  return changesUses
    ? changeableUsesOfTypes(
        addressRecordOf(ctx, { mergesAddressTypes }).entry.types
      )
    : []
}

const postedUses = (ctx, offeredUses) =>
  checkedValuesOf(ctx.body.addressUses).filter((use) =>
    offeredUses.includes(use)
  )

function useItemsOf(ctx, offeredUses, checkedUses) {
  const { options, optionHints } = ctx.page.content.text.uses
  const showsHints = isChangeMode(ctx)
  return offeredUses.map((use) => ({
    value: use,
    text: options[use],
    hint: showsHints ? { text: optionHints[use] } : undefined,
    checked: checkedUses.includes(use)
  }))
}

function usesErrorsOf(ctx, offeredUses, uses) {
  return uses.length
    ? {}
    : {
        addressUses: {
          text: ctx.page.content.text.errors.addressUses,
          href: `#address-use-${offeredUses[0]}`
        }
      }
}

function usesFieldsetOf(ctx, findsByPostcode) {
  const words = ctx.page.content.text.uses
  if (isChangeMode(ctx)) {
    return { legend: words.changeLegend, hint: words.changeHint }
  }
  return {
    legend: findsByPostcode ? words.legendFound : words.legend,
    hint: words.hint
  }
}

function addressFieldsOf(ctx, { category, manualAddress }) {
  const words = ctx.page.content.text
  if (category?.findsByPostcode) {
    return {
      addressFieldWords: words.foundAddressFields,
      omitsCounty: true,
      countryItems: homeCountryItems()
    }
  }
  if (category) {
    const fieldWords = words.categoryAddressFields
    return {
      addressFieldWords: fieldWords,
      omitsCounty: true,
      countryItems: [
        {
          value: '',
          text: fieldWords.selectCountry,
          selected: !manualAddress.country
        },
        ...countryItemsOf(manualAddress.country)
      ]
    }
  }
  return {
    addressFieldWords: words.manualFields,
    omitsCounty: false,
    countryItems: countryItemsOf(manualAddress.country)
  }
}

const usesLabelOf = (ctx, uses) =>
  uses.map((use) => ctx.page.content.text.uses.options[use]).join(', ')

const startingUsesOf = (ctx, { mergesAddressTypes }) =>
  isChangeMode(ctx)
    ? usesOfTypes(addressRecordOf(ctx, { mergesAddressTypes }).entry.types)
    : [ctx.data[PRESELECTED_USE_KEY]].filter(Boolean)

function clearChosenCategory(data) {
  Object.assign(data, {
    addressBookAddressCategory: null,
    addressBookAddressType: null,
    [PRESELECTED_USE_KEY]: null,
    foundAddress: null
  })
}

const queryOf = (ctx) =>
  isChangeMode(ctx)
    ? { [ADDRESS_ID_QUERY_NAME]: requestedValue(ctx, ADDRESS_ID_QUERY_NAME) }
    : Object.fromEntries(
        [[FROM_QUERY_NAME, requestedValue(ctx, FROM_QUERY_NAME)]].filter(
          ([, value]) => value
        )
      )

function exitsOf(ctx, returnTarget, { asBuilt, opensFindAddress }) {
  const words = ctx.page.content.text
  const { journey } = ctx
  if (isChangeMode(ctx)) {
    const viewAddress = addressOfPage(
      journey,
      'address-book-view',
      queryOf(ctx)
    )
    return {
      backHref: viewAddress,
      cancelHref: viewAddress,
      cancelText: words.cancel.change
    }
  }
  if (addsAsBuiltForSection(ctx, returnTarget, { asBuilt })) {
    return {
      backHref: pickerAddressOfSection(journey, returnTarget.from),
      cancelHref: addressOfPage(journey, 'notification-hub')
    }
  }
  const returnHrefs = {
    section: () => pickerAddressOfSection(journey, returnTarget.from),
    contact: () => addressOfPage(journey, 'contact-address-for-consignment')
  }
  return {
    backHref:
      returnHrefs[returnTarget.kind]?.() ??
      addressOfPage(
        journey,
        opensFindAddress && chosenCategoryOf(ctx)?.findsByPostcode
          ? 'find-address'
          : 'address-book-add'
      ),
    cancelHref:
      returnHrefs[returnTarget.kind]?.() ??
      addressOfPage(journey, 'address-book'),
    cancelText: words.cancel.addressBook
  }
}

const addressBookQueryOf = (category) =>
  category ? { [ADDRESS_CATEGORY_QUERY_NAME]: category.value } : {}

function addAddress(ctx, { manualAddress, uses, returnTarget }) {
  const { data, journey, page } = ctx
  const category = chosenCategoryOf(ctx)
  const record = recordOfManualAddress({
    id: `added-address-${Date.now()}`,
    types: uses ?? [addressTypeOf(ctx, returnTarget)],
    typeLabel: uses ? usesLabelOf(ctx, uses) : undefined,
    manualAddress
  })
  addEntry(data, record)
  clearChosenCategory(data)
  console.info('Address added to the address book', {
    journeyId: journey.id,
    pageId: page.id,
    addressId: record.id,
    addressTypes: record.types
  })
  if (returnTarget.kind === 'contact') {
    chooseContactAddress(data, record.id)
    data.contactAddressSuccessMessage = record.name
    return {
      redirect: addressOfPage(journey, 'contact-address-for-consignment')
    }
  }
  data.addressBookSuccessMessage = { kind: 'added', name: record.name }
  return {
    redirect: addressOfPage(
      journey,
      'address-book',
      addressBookQueryOf(category)
    )
  }
}

function sectionUsesModelOf(ctx, adding, values) {
  const words = ctx.page.content.text.sectionAdd
  return {
    asksForUses: false,
    useItems: otherUseItemsOf(words, adding, values?.uses ?? []),
    usesHint: filled(words.uses.hint, {
      use: sentenceCasedName(words.uses.options[adding.sectionUse])
    })
  }
}

function usesModelOf(
  ctx,
  { returnTarget, offeredUses, readOptions, values, asBuilt }
) {
  if (addsAsBuiltForSection(ctx, returnTarget, { asBuilt })) {
    return sectionUsesModelOf(ctx, returnTarget.adding, values)
  }
  if (!offeredUses.length) {
    return { asksForUses: false, useItems: [] }
  }
  return {
    asksForUses: true,
    usesFieldset: usesFieldsetOf(
      ctx,
      Boolean(chosenCategoryOf(ctx)?.findsByPostcode)
    ),
    useItems: useItemsOf(
      ctx,
      offeredUses,
      values?.uses ?? startingUsesOf(ctx, readOptions)
    )
  }
}

function asBuiltFormModelOf(ctx, returnTarget, { asBuilt }) {
  if (!asBuilt) {
    return {}
  }
  const words = ctx.page.content.text
  const changeMode = isChangeMode(ctx)
  const addsForSection = addsAsBuiltForSection(ctx, returnTarget, { asBuilt })
  return {
    caption: changeMode ? undefined : words.caption,
    addsForSection,
    addsFromAddressBookAsBuilt: !changeMode && !addsForSection,
    buildDifferences:
      words.buildDifferencesOpenedFrom[
        addsForSection ? 'section' : 'addressBook'
      ]
  }
}

function validatedSectionAdd(ctx, { returnTarget, manualAddress, asBuilt }) {
  const uses = asBuilt ? postedOtherUses(ctx, returnTarget.adding) : []
  const errors = manualAddressErrors(manualAddress, ctx.page.content.text)
  return Object.keys(errors).length
    ? refusal({ errors, values: { manualAddress, uses } })
    : {
        ok: true,
        value: {
          manualAddress,
          uses,
          chosenForSection: isChosenForSection(ctx)
        }
      }
}

function addAddressForSection(
  ctx,
  { manualAddress, uses, chosenForSection, returnTarget },
  { asBuilt }
) {
  saveAddressForSection(ctx, {
    adding: returnTarget.adding,
    manualAddress,
    uses,
    chosenForSection,
    placeOnOneLine: asBuilt
  })
  clearChosenCategory(ctx.data)
  return { redirect: pickerAddressOfSection(ctx.journey, returnTarget.from) }
}

function changeAddress(ctx, { manualAddress, uses }) {
  const { data, journey, page } = ctx
  const addressId = requestedValue(ctx, ADDRESS_ID_QUERY_NAME)
  changeEntry(
    data,
    addressId,
    manualAddress,
    uses ? { types: uses, typeLabel: usesLabelOf(ctx, uses) } : {}
  )
  data.addressBookSuccessMessage = {
    kind: 'updated',
    name: manualAddress.nameOrOrganisation
  }
  console.info('Address changed in the address book', {
    journeyId: journey.id,
    pageId: page.id,
    addressId
  })
  return { redirect: addressOfPage(journey, 'address-book') }
}

/**
 * The address details page's hooks, for adding an address and for changing
 * an address book entry.
 * @param {object} [options]
 * @param {boolean} [options.changesUses] Whether changing an entry also asks what it can be used for, and says the change leaves existing notifications as they are.
 * @param {boolean} [options.asksForContactAddress] Whether the page adds an address for the contact address page, when opened from it.
 * @param {boolean} [options.offersAddressDesigns] Follows the session's address designs: in add mode the uses start with the one the individual address type chosen on the add page stands for, and in change mode the page reads and changes the entry the address types design merges.
 * @param {'designed'|'as-built'} [options.detailsForm] The form of the page when adding. 'designed' (the default) offers a search first, unless a category was chosen. 'as-built' shows the page file's `caption` and every `manualFields` field at once, with no search, whatever category was chosen. From an address section it also shows the notification status, asks the page file's `sectionAdd` other uses question, saves and selects the address or saves it without choosing it, both returning to the section's picker, and cancels by a link to the notification overview. From the address book, it saves with one button and cancels by a link to the address book. It shows the page file's `buildDifferencesOpenedFrom.section` note when adding from a section, and its `buildDifferencesOpenedFrom.addressBook` note otherwise, changing included.
 * @param {boolean} [options.opensFindAddress] Whether adding goes back to the find address page when the chosen category is found by postcode, rather than to the add page. Defaults to true.
 */
const addressBookLookupPageOf = ({
  changesUses = false,
  asksForContactAddress = false,
  offersAddressDesigns = false,
  detailsForm = 'designed',
  opensFindAddress = true
} = {}) => {
  const formOptions = { asBuilt: detailsForm === 'as-built', opensFindAddress }
  const { asBuilt } = formOptions

  return {
    getOnError: true,

    load(ctx) {
      if (isChangeMode(ctx)) {
        const { redirect } = addressRecordOf(
          ctx,
          addressReadOptionsFor(ctx.data, { offersAddressDesigns })
        )
        return redirect ? { redirect } : undefined
      }
      const returnTarget = returnOf(ctx, { asksForContactAddress })
      warnOfUnknownReturn(ctx, returnTarget)
      if (
        returnTarget.kind !== 'section' &&
        !addressTypeOf(ctx, returnTarget)
      ) {
        console.warn('Address type not chosen, redirected', {
          journeyId: ctx.journey.id,
          pageId: ctx.page.id
        })
        return { redirect: addressOfPage(ctx.journey, 'address-book-add') }
      }
      return undefined
    },

    get(ctx, model) {
      const words = ctx.page.content.text
      const changeMode = isChangeMode(ctx)
      const errors = model.errors ?? {}
      const returnTarget = returnOf(ctx, { asksForContactAddress })
      const exits = exitsOf(ctx, returnTarget, formOptions)
      const category = chosenCategoryOf(ctx)
      const fieldsCategory = fieldsCategoryOf(ctx, formOptions)
      const readOptions = addressReadOptionsFor(ctx.data, {
        offersAddressDesigns
      })
      const offeredUses = offeredUsesOf(ctx, {
        changesUses,
        ...readOptions,
        returnTarget
      })
      const manualAddress =
        model.values?.manualAddress ??
        (changeMode
          ? addressRecordOf(ctx, readOptions).entry.details
          : startingManualAddress(ctx, fieldsCategory))
      Object.assign(model, {
        ...usesModelOf(ctx, {
          returnTarget,
          offeredUses,
          readOptions,
          values: model.values,
          asBuilt
        }),
        changeNotice:
          changeMode && changesUses ? words.changeNotice : undefined,
        errors,
        errorList: errorListOf(errors),
        manualAddress,
        ...addressFieldsOf(ctx, { category: fieldsCategory, manualAddress }),
        formAction: addressOfPage(
          ctx.journey,
          'address-book-lookup',
          queryOf(ctx)
        ),
        isChange: changeMode,
        isManualShown:
          changeMode || asBuilt || Boolean(category) || Boolean(model.values),
        offersSearch: !changeMode && !asBuilt && !offeredUses.length,
        searchOptionsJson:
          changeMode || asBuilt || category
            ? ''
            : JSON.stringify(searchOptions()),
        heading: changeMode ? words.headings.change : words.headings.add,
        ...asBuiltFormModelOf(ctx, returnTarget, formOptions),
        ...exits,
        backLink: exits.backHref
      })
    },

    validate(ctx) {
      if (ctx.body.action === 'cancel') {
        return { ok: true, value: { cancelled: true } }
      }
      const changeMode = isChangeMode(ctx)
      const returnTarget = returnOf(ctx, { asksForContactAddress })
      if (!changeMode) {
        warnOfUnknownReturn(ctx, returnTarget)
      }
      const manualAddress = postedManualAddress(ctx.body)
      if (!changeMode && returnTarget.kind === 'section') {
        return validatedSectionAdd(ctx, {
          returnTarget,
          manualAddress,
          asBuilt
        })
      }
      const readOptions = addressReadOptionsFor(ctx.data, {
        offersAddressDesigns
      })
      const offeredUses = offeredUsesOf(ctx, {
        changesUses,
        ...readOptions,
        returnTarget
      })
      const uses = offeredUses.length ? postedUses(ctx, offeredUses) : undefined
      const errors = {
        ...manualAddressErrors(manualAddress, ctx.page.content.text),
        ...(offeredUses.length ? usesErrorsOf(ctx, offeredUses, uses) : {})
      }
      return Object.keys(errors).length
        ? refusal({ errors, values: { manualAddress, uses } })
        : { ok: true, value: { manualAddress, uses } }
    },

    process(ctx, { cancelled, manualAddress, uses, chosenForSection }) {
      const returnTarget = returnOf(ctx, { asksForContactAddress })
      if (cancelled) {
        clearChosenCategory(ctx.data)
        return { redirect: exitsOf(ctx, returnTarget, formOptions).cancelHref }
      }
      if (isChangeMode(ctx)) {
        return changeAddress(ctx, { manualAddress, uses })
      }
      return returnTarget.kind === 'section'
        ? addAddressForSection(
            ctx,
            { manualAddress, uses, chosenForSection, returnTarget },
            formOptions
          )
        : addAddress(ctx, { manualAddress, uses, returnTarget })
    }
  }
}

module.exports = { addressBookLookupPageOf }
