const {
  addEntry,
  changeEntry,
  recordOfManualAddress
} = require('../converted-heroku/address-book-entries')
const {
  MANUAL_ADDRESS_FIELDS,
  HOME_COUNTRY,
  countryItemsOf,
  kebabCased,
  missingRequiredFieldErrors,
  upperFirst
} = require('../converted-heroku/address-fields')
const { searchOptions } = require('../converted-heroku/address-search')
const {
  addressSectionNamed,
  storeAddressInSection
} = require('./address-sections')
const { chooseContactAddress } = require('./contact-addresses')
const { addressOfPage } = require('../converted-heroku/journey-pages')
const { errorListOf, refusal } = require('../converted-heroku/page-errors')
const {
  ADDRESS_ID_QUERY_NAME,
  FROM_QUERY_NAME,
  addressRecordOf,
  requestedValue
} = require('./page-subject')
const { pickerAddressOfSection } = require('./picker-address')
const { trimmed } = require('../converted-heroku/posted-values')

const CONTACT_RETURN = 'contact-address'
const CONTACT_ADDRESS_TYPE = 'branch-address'

const isChangeMode = (ctx) =>
  Boolean(requestedValue(ctx, ADDRESS_ID_QUERY_NAME))

function returnOf(ctx) {
  const from = requestedValue(ctx, FROM_QUERY_NAME)
  if (from === CONTACT_RETURN) {
    return { kind: 'contact', from, type: CONTACT_ADDRESS_TYPE }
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

const addressTypeOf = (ctx) =>
  returnOf(ctx).type ?? ctx.data.addressBookAddressType

const ADDRESS_BOOK_MANUAL_FIELDS = MANUAL_ADDRESS_FIELDS.map((field) =>
  field === 'name' ? 'nameOrOrganisation' : field
)

const emptyManualAddress = () => ({
  ...Object.fromEntries(ADDRESS_BOOK_MANUAL_FIELDS.map((field) => [field, ''])),
  country: HOME_COUNTRY
})

const postedFieldName = (field) => `addressBookManual${upperFirst(field)}`

const postedManualAddress = (body) =>
  Object.fromEntries(
    ADDRESS_BOOK_MANUAL_FIELDS.map((field) => [
      field,
      trimmed(body[postedFieldName(field)])
    ])
  )

const queryOf = (ctx) =>
  isChangeMode(ctx)
    ? { [ADDRESS_ID_QUERY_NAME]: requestedValue(ctx, ADDRESS_ID_QUERY_NAME) }
    : Object.fromEntries(
        [[FROM_QUERY_NAME, requestedValue(ctx, FROM_QUERY_NAME)]].filter(
          ([, value]) => value
        )
      )

function exitsOf(ctx) {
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
  const returnTarget = returnOf(ctx)
  const returnHrefs = {
    section: () => pickerAddressOfSection(journey, returnTarget.from),
    contact: () => addressOfPage(journey, 'contact-address-for-consignment')
  }
  return {
    backHref:
      returnHrefs[returnTarget.kind]?.() ??
      addressOfPage(journey, 'address-book-add'),
    cancelHref:
      returnHrefs[returnTarget.kind]?.() ??
      addressOfPage(journey, 'address-book'),
    cancelText: words.cancel.addressBook
  }
}

function errorsOf(manualAddress, words) {
  return missingRequiredFieldErrors({
    fields: ADDRESS_BOOK_MANUAL_FIELDS,
    posted: manualAddress,
    words: words.errors,
    errorOf: (field, text) => [
      postedFieldName(field),
      { text, href: `#address-book-manual-${kebabCased(field)}` }
    ]
  })
}

function addAddress(ctx, manualAddress) {
  const { data, journey, page } = ctx
  const target = returnOf(ctx)
  const record = recordOfManualAddress({
    id: `added-address-${Date.now()}`,
    types: [addressTypeOf(ctx)],
    manualAddress
  })
  addEntry(data, record)
  data.addressBookAddressType = null
  console.info('Address added to the address book', {
    journeyId: journey.id,
    pageId: page.id,
    addressId: record.id
  })
  if (target.kind === 'section') {
    storeAddressInSection(data, target.from, record)
    data.consignmentAddressSuccessMessage = record.name
    return { redirect: pickerAddressOfSection(journey, target.from) }
  }
  if (target.kind === 'contact') {
    chooseContactAddress(data, record.id)
    data.contactAddressSuccessMessage = record.name
    return {
      redirect: addressOfPage(journey, 'contact-address-for-consignment')
    }
  }
  data.addressBookSuccessMessage = { kind: 'added', name: record.name }
  return { redirect: addressOfPage(journey, 'address-book') }
}

function changeAddress(ctx, manualAddress) {
  const { data, journey, page } = ctx
  const addressId = requestedValue(ctx, ADDRESS_ID_QUERY_NAME)
  changeEntry(data, addressId, manualAddress)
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

const addressBookLookupPage = {
  getOnError: true,

  load(ctx) {
    if (isChangeMode(ctx)) {
      const { redirect } = addressRecordOf(ctx)
      return redirect ? { redirect } : undefined
    }
    warnOfUnknownReturn(ctx, returnOf(ctx))
    if (!addressTypeOf(ctx)) {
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
    const exits = exitsOf(ctx)
    const manualAddress =
      model.values ??
      (changeMode ? addressRecordOf(ctx).entry.details : emptyManualAddress())
    Object.assign(model, {
      errors,
      errorList: errorListOf(errors),
      manualAddress,
      countryItems: countryItemsOf(manualAddress.country),
      formAction: addressOfPage(
        ctx.journey,
        'address-book-lookup',
        queryOf(ctx)
      ),
      isChange: changeMode,
      isManualShown: changeMode || Boolean(model.values),
      searchOptionsJson: changeMode ? '' : JSON.stringify(searchOptions()),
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
      warnOfUnknownReturn(ctx, returnOf(ctx))
    }
    const manualAddress = postedManualAddress(ctx.body)
    const errors = errorsOf(manualAddress, ctx.page.content.text)
    return Object.keys(errors).length
      ? refusal({ errors, values: manualAddress })
      : { ok: true, value: { manualAddress } }
  },

  process(ctx, { cancelled, manualAddress }) {
    if (cancelled) {
      ctx.data.addressBookAddressType = null
      return { redirect: exitsOf(ctx).cancelHref }
    }
    return isChangeMode(ctx)
      ? changeAddress(ctx, manualAddress)
      : addAddress(ctx, manualAddress)
  }
}

module.exports = { addressBookLookupPage }
