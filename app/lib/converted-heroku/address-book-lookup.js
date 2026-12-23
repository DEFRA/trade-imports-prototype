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
const {
  addressSectionNamed,
  storeAddressInSection
} = require('./address-sections')
const { chooseContactAddress } = require('./contact-addresses')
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

const isChangeMode = (ctx) =>
  Boolean(requestedValue(ctx, ADDRESS_ID_QUERY_NAME))

function returnOf(ctx, { asksForContactAddress }) {
  const from = requestedValue(ctx, FROM_QUERY_NAME)
  if (asksForContactAddress && from === 'contact-address') {
    return { kind: 'contact', from, type: 'branch-address' }
  }
  const section = addressSectionNamed(from)
  if (section) {
    return { kind: 'section', from, section, type: section.types[0] }
  }
  return { kind: 'none', from }
}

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

function startingManualAddress(ctx) {
  const category = chosenCategoryOf(ctx)
  return {
    ...emptyManualAddress(),
    ...(category && !category.findsByPostcode && { country: '' }),
    ...foundAddressFor(ctx.data, 'address-book')
  }
}

function offeredUsesOf(ctx, { changesUses, mergesAddressTypes }) {
  if (!isChangeMode(ctx)) {
    return chosenCategoryOf(ctx)?.uses ?? []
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

function exitsOf(ctx, returnTarget) {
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
  const returnHrefs = {
    section: () => pickerAddressOfSection(journey, returnTarget.from),
    contact: () => addressOfPage(journey, 'contact-address-for-consignment')
  }
  return {
    backHref:
      returnHrefs[returnTarget.kind]?.() ??
      addressOfPage(
        journey,
        chosenCategoryOf(ctx)?.findsByPostcode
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
  if (returnTarget.kind === 'section') {
    storeAddressInSection(data, returnTarget.from, record)
    data.consignmentAddressSuccessMessage = record.name
    return { redirect: pickerAddressOfSection(journey, returnTarget.from) }
  }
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
 */
const addressBookLookupPageOf = ({
  changesUses = false,
  asksForContactAddress = false,
  offersAddressDesigns = false
} = {}) => {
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
      if (!addressTypeOf(ctx, returnTarget)) {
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
      const exits = exitsOf(ctx, returnOf(ctx, { asksForContactAddress }))
      const category = chosenCategoryOf(ctx)
      const readOptions = addressReadOptionsFor(ctx.data, {
        offersAddressDesigns
      })
      const offeredUses = offeredUsesOf(ctx, { changesUses, ...readOptions })
      const findsByPostcode = Boolean(category?.findsByPostcode)
      const manualAddress =
        model.values?.manualAddress ??
        (changeMode
          ? addressRecordOf(ctx, readOptions).entry.details
          : startingManualAddress(ctx))
      Object.assign(model, {
        asksForUses: offeredUses.length > 0,
        ...(offeredUses.length
          ? {
              usesFieldset: usesFieldsetOf(ctx, findsByPostcode),
              useItems: useItemsOf(
                ctx,
                offeredUses,
                model.values?.uses ?? startingUsesOf(ctx, readOptions)
              )
            }
          : { useItems: [] }),
        changeNotice:
          changeMode && changesUses ? words.changeNotice : undefined,
        errors,
        errorList: errorListOf(errors),
        manualAddress,
        ...addressFieldsOf(ctx, { category, manualAddress }),
        formAction: addressOfPage(
          ctx.journey,
          'address-book-lookup',
          queryOf(ctx)
        ),
        isChange: changeMode,
        isManualShown: changeMode || Boolean(category) || Boolean(model.values),
        searchOptionsJson:
          changeMode || category ? '' : JSON.stringify(searchOptions()),
        heading: changeMode ? words.headings.change : words.headings.add,
        ...exits,
        backLink: exits.backHref
      })
    },

    validate(ctx) {
      if (ctx.body.action === 'cancel') {
        return { ok: true, value: { cancelled: true } }
      }
      if (!isChangeMode(ctx)) {
        warnOfUnknownReturn(ctx, returnOf(ctx, { asksForContactAddress }))
      }
      const readOptions = addressReadOptionsFor(ctx.data, {
        offersAddressDesigns
      })
      const offeredUses = offeredUsesOf(ctx, { changesUses, ...readOptions })
      const manualAddress = postedManualAddress(ctx.body)
      const uses = offeredUses.length ? postedUses(ctx, offeredUses) : undefined
      const errors = {
        ...manualAddressErrors(manualAddress, ctx.page.content.text),
        ...(offeredUses.length ? usesErrorsOf(ctx, offeredUses, uses) : {})
      }
      return Object.keys(errors).length
        ? refusal({ errors, values: { manualAddress, uses } })
        : { ok: true, value: { manualAddress, uses } }
    },

    process(ctx, { cancelled, manualAddress, uses }) {
      const returnTarget = returnOf(ctx, { asksForContactAddress })
      if (cancelled) {
        clearChosenCategory(ctx.data)
        return { redirect: exitsOf(ctx, returnTarget).cancelHref }
      }
      return isChangeMode(ctx)
        ? changeAddress(ctx, { manualAddress, uses })
        : addAddress(ctx, { manualAddress, uses, returnTarget })
    }
  }
}

module.exports = { addressBookLookupPageOf }
