const {
  addressCategoryNamed,
  addressCategoryOfSection
} = require('./address-categories')
const {
  checkedPostcode,
  chosenFoundAddress,
  resultItemsOf
} = require('./address-lookup-step')
const { filled } = require('./filled-text')
const { addressOfPage, wordsOfPage } = require('./journey-pages')
const { errorListOf, refusal } = require('./page-errors')
const { pickerSectionOf, requestedValue } = require('./page-subject')
const {
  SECTION_QUERY_NAME,
  pickerAddressOfSection
} = require('./picker-address')
const { trimmed } = require('./posted-values')
const { lookupPostcode } = require('../postcode-lookup/lookup-postcode')

const ADDRESS_BOOK_STEP_ID = 'address-book'

function addressBookStep(ctx) {
  const { journey } = ctx
  const words = ctx.page.content.text
  return {
    id: ADDRESS_BOOK_STEP_ID,
    findsByPostcode: Boolean(
      addressCategoryNamed(ctx.data.addressBookAddressCategory)?.findsByPostcode
    ),
    query: {},
    heading: wordsOfPage(journey, 'find-address').headings.addressBook,
    backHref: addressOfPage(journey, 'address-book-add'),
    detailsPageId: 'address-book-lookup',
    manualHref: addressOfPage(journey, 'address-book-lookup'),
    cancelHref: addressOfPage(journey, 'address-book'),
    cancelText: words.cancel.addressBook
  }
}

function pickerStep(ctx, section) {
  const { journey } = ctx
  const words = ctx.page.content.text
  const query = { [SECTION_QUERY_NAME]: section.id }
  return {
    id: section.id,
    findsByPostcode: Boolean(
      addressCategoryOfSection(section)?.category.findsByPostcode
    ),
    query,
    heading: wordsOfPage(journey, 'find-address').headings.sections[section.id],
    backHref: pickerAddressOfSection(journey, section.id),
    detailsPageId: 'consignment-add-address',
    manualHref: addressOfPage(journey, 'consignment-add-address', query),
    cancelHref: addressOfPage(journey, 'notification-hub'),
    cancelText: words.cancel.notification
  }
}

const offersAddressBook = (journey) => journey.byId.has('address-book-add')

function openingStepOf(ctx) {
  if (
    !requestedValue(ctx, SECTION_QUERY_NAME) &&
    offersAddressBook(ctx.journey)
  ) {
    return { step: addressBookStep(ctx) }
  }
  const { section, redirect } = pickerSectionOf(ctx)
  return redirect ? { redirect } : { step: pickerStep(ctx, section) }
}

function redirectUnlessFoundByPostcode(ctx) {
  const { step, redirect } = openingStepOf(ctx)
  if (redirect) {
    return { redirect }
  }
  if (step.findsByPostcode) {
    return undefined
  }
  console.warn(
    'Find address opened for a step not found by postcode, redirected to its step',
    {
      journeyId: ctx.journey.id,
      pageId: ctx.page.id,
      addressCategory: ctx.data.addressBookAddressCategory ?? null,
      sectionId: step.query[SECTION_QUERY_NAME] ?? null
    }
  )
  return { redirect: step.backHref }
}

const exitsOf = ({ manualHref, cancelHref, cancelText }) => ({
  manualHref,
  cancelHref,
  cancelText
})

const findAddressPage = {
  getOnError: true,

  load: redirectUnlessFoundByPostcode,

  get(ctx, model) {
    const { step } = openingStepOf(ctx)
    const errors = model.errors ?? {}
    Object.assign(model, {
      errors,
      errorList: errorListOf(errors),
      postcodeInput:
        model.values?.postcode ?? ctx.data.findAddressPostcode ?? '',
      formAction: addressOfPage(ctx.journey, ctx.page.id, step.query),
      backLink: step.backHref,
      heading: step.heading,
      ...exitsOf(step),
      addsForSection: step.id !== ADDRESS_BOOK_STEP_ID
    })
  },

  validate(ctx) {
    const words = ctx.page.content.text
    const posted = trimmed(ctx.body.findAddressPostcode)
    const checked = checkedPostcode(posted, {
      missingText: words.errors.postcodeMissing,
      invalidText: words.errors.postcodeInvalid,
      field: 'findAddressPostcode',
      href: '#postcode'
    })
    return checked.refusal
      ? refusal({
          errors: checked.refusal.errors,
          values: { postcode: posted }
        })
      : { ok: true, value: { postcode: checked.postcode } }
  },

  process(ctx, { postcode }) {
    const { step } = openingStepOf(ctx)
    ctx.data.findAddressPostcode = postcode
    return {
      redirect: addressOfPage(ctx.journey, 'find-address-select', step.query)
    }
  }
}

async function addressesAtChosenPostcode(ctx) {
  const lookup = await lookupPostcode(ctx.data.findAddressPostcode ?? '')
  return lookup.status === 'found' || lookup.status === 'none'
    ? { postcode: lookup.postcode, addresses: lookup.addresses }
    : undefined
}

function addressItemsOf(words, addresses, postcode) {
  const countText =
    addresses.length === 1
      ? words.addressCount.one
      : filled(words.addressCount.many, { count: addresses.length })
  return [{ value: '', text: countText }, ...resultItemsOf(addresses, postcode)]
}

const findAddressSelectPage = {
  getOnError: true,

  async load(ctx) {
    const redirect = redirectUnlessFoundByPostcode(ctx)
    if (redirect) {
      return redirect
    }
    if (await addressesAtChosenPostcode(ctx)) {
      return undefined
    }
    console.warn('No postcode chosen to find addresses at, redirected', {
      journeyId: ctx.journey.id,
      pageId: ctx.page.id
    })
    return {
      redirect: addressOfPage(
        ctx.journey,
        'find-address',
        openingStepOf(ctx).step.query
      )
    }
  },

  async get(ctx, model) {
    const words = ctx.page.content.text
    const { step } = openingStepOf(ctx)
    const { postcode, addresses } = await addressesAtChosenPostcode(ctx)
    const errors = model.errors ?? {}
    const findAddress = addressOfPage(ctx.journey, 'find-address', step.query)
    Object.assign(model, {
      errors,
      errorList: errorListOf(errors),
      ...exitsOf(step),
      addsForSection: step.id !== ADDRESS_BOOK_STEP_ID,
      heading: addresses.length
        ? words.headings.found
        : filled(words.headings.none, { postcode }),
      postcode,
      addressItems: addressItemsOf(words, addresses, postcode),
      hasAddresses: addresses.length > 0,
      formAction: addressOfPage(ctx.journey, ctx.page.id, step.query),
      backLink: findAddress,
      changeHref: findAddress
    })
  },

  async validate(ctx) {
    const found = await addressesAtChosenPostcode(ctx)
    const address = found
      ? chosenFoundAddress(found, trimmed(ctx.body.foundAddressId))
      : undefined
    if (address === undefined) {
      return refusal({
        errors: {
          foundAddressId: {
            text: ctx.page.content.text.errors.addressNotChosen,
            href: '#address-id'
          }
        },
        values: {}
      })
    }
    return { ok: true, value: { address } }
  },

  process(ctx, { address }) {
    const { step } = openingStepOf(ctx)
    ctx.data.foundAddress = { step: step.id, address }
    console.info('Found address chosen, returned to the address details', {
      journeyId: ctx.journey.id,
      pageId: ctx.page.id,
      postcode: address.postcode,
      returnedTo: step.detailsPageId
    })
    return {
      redirect: addressOfPage(ctx.journey, step.detailsPageId, step.query)
    }
  }
}

/**
 * The address chosen on the find address pages for one step.
 * @param {object} data The session data.
 * @param {string} stepId The step the address was found for: 'address-book' or a section id.
 * @returns {object|undefined} The found address, when it was found for that step.
 */
const foundAddressFor = (data, stepId) =>
  data.foundAddress?.step === stepId ? data.foundAddress.address : undefined

module.exports = { findAddressPage, findAddressSelectPage, foundAddressFor }
