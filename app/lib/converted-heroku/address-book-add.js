const {
  addressCategoryNamed,
  individualAddressTypeNamed
} = require('./address-categories')
const { listDesignFor } = require('./design-switches')
const { addressOfPage } = require('./journey-pages')
const { errorListOf, refusal } = require('./page-errors')
const { listedAnswer } = require('./posted-values')
const { ADDING_TRANSPORTER_FROM_ADDRESS_BOOK_KEY } = require('./transporters')

const PRESELECTED_USE_KEY = 'addressBookPreselectedUse'

const listedAddressTypes = (ctx) =>
  ctx.page.content.text.addressTypeOptions.filter(({ divider }) => !divider)

const radioItemsOf = (options, checkedValue) =>
  options.map(({ divider, value, text, hint }) =>
    divider
      ? { divider }
      : {
          value,
          text,
          hint: { text: hint },
          checked: value === checkedValue
        }
  )

const addressTypePage = {
  load(ctx) {
    ctx.data.addressBookAddressType = null
  },

  get(ctx, model) {
    model.choice = {
      name: 'addressType',
      idPrefix: 'address-type',
      items: radioItemsOf(
        ctx.page.content.text.addressTypeOptions,
        ctx.data.addressBookAddressType
      )
    }
  },

  validate(ctx) {
    const addressType = listedAnswer(ctx, {
      field: 'addressType',
      options: listedAddressTypes(ctx)
    })
    return { ok: true, value: { addressType } }
  },

  process(ctx, { addressType }) {
    ctx.data.addressBookAddressType = addressType
  }
}

function firstPageOfCategory(journey, category, { opensFindAddress }) {
  if (category.addsTransporter) {
    return addressOfPage(journey, 'transporter-add')
  }
  return addressOfPage(
    journey,
    opensFindAddress && category.findsByPostcode
      ? 'find-address'
      : 'address-book-lookup'
  )
}

function chooseCategory(
  ctx,
  addressCategory,
  { returnsTransportersToAddressBook, opensFindAddress }
) {
  const category = addressCategoryNamed(addressCategory)
  Object.assign(ctx.data, {
    addressBookAddressCategory: category.value,
    addressBookAddressType: category.defaultAddressType
  })
  if (returnsTransportersToAddressBook) {
    ctx.data[ADDING_TRANSPORTER_FROM_ADDRESS_BOOK_KEY] =
      category.addsTransporter
  }
  return {
    redirect: firstPageOfCategory(ctx.journey, category, { opensFindAddress })
  }
}

function chooseIndividualType(ctx, value, options) {
  const { category, addressType, transporterType } =
    individualAddressTypeNamed(value)
  const { redirect } = chooseCategory(ctx, category, options)
  if (transporterType) {
    ctx.data.transporterAddType = transporterType
    return {
      redirect: addressOfPage(ctx.journey, `transporter-add-${transporterType}`)
    }
  }
  Object.assign(ctx.data, {
    addressBookAddressType: addressType,
    [PRESELECTED_USE_KEY]: addressType
  })
  return { redirect }
}

const addressCategoryPageOf = ({
  offersAddressDesigns,
  returnsTransportersToAddressBook,
  opensFindAddress
}) => {
  const choiceOptions = { returnsTransportersToAddressBook, opensFindAddress }
  const choiceOf = (ctx) =>
    listDesignFor(ctx.data, { offersAddressDesigns })
      ? {
          field: 'addressType',
          idPrefix: 'address-type',
          optionsKey: 'individualTypeOptions'
        }
      : {
          field: 'addressCategory',
          idPrefix: 'address-category',
          optionsKey: 'categoryOptions'
        }

  return {
    getOnError: true,

    load(ctx) {
      Object.assign(ctx.data, {
        addressBookAddressCategory: null,
        addressBookAddressType: null,
        [PRESELECTED_USE_KEY]: null,
        foundAddress: null
      })
      if (returnsTransportersToAddressBook) {
        ctx.data[ADDING_TRANSPORTER_FROM_ADDRESS_BOOK_KEY] = false
      }
    },

    get(ctx, model) {
      const errors = model.errors ?? {}
      const { field, idPrefix, optionsKey } = choiceOf(ctx)
      Object.assign(model, {
        errors,
        errorList: errorListOf(errors),
        choice: {
          name: field,
          idPrefix,
          items: radioItemsOf(
            ctx.page.content.text[optionsKey],
            model.values?.[field]
          )
        }
      })
    },

    validate(ctx) {
      const words = ctx.page.content.text
      const { field, idPrefix, optionsKey } = choiceOf(ctx)
      const chosen = listedAnswer(ctx, { field, options: words[optionsKey] })
      return chosen
        ? { ok: true, value: { [field]: chosen } }
        : refusal({
            errors: {
              [field]: {
                text: words.errors.addressCategory,
                href: `#${idPrefix}`
              }
            },
            values: {}
          })
    },

    process(ctx, { addressCategory, addressType }) {
      return addressType
        ? chooseIndividualType(ctx, addressType, choiceOptions)
        : chooseCategory(ctx, addressCategory, choiceOptions)
    }
  }
}

/**
 * The address book's add page: with `choosesCategory`, the visitor chooses a
 * category of address, which decides the pages that follow; otherwise one
 * address type.
 * @param {object} [options]
 * @param {boolean} [options.choosesCategory] The visitor chooses a category of address.
 * @param {boolean} [options.offersAddressDesigns] With `choosesCategory`, follows the session's address book list design: with one chosen, the page offers the page file's `individualTypeOptions` in place of the categories, records the address type an individual type stands for as the use to start with, and opens a transporter type's own add page.
 * @param {boolean} [options.returnsTransportersToAddressBook] With `choosesCategory`, records in the session whether the visitor is adding a transporter from the address book, so the add transporter pages return there.
 * @param {boolean} [options.opensFindAddress] With `choosesCategory`, a category found by postcode opens the find address page rather than the address details page. Defaults to true.
 */
const addressBookAddPageOf = ({
  choosesCategory = false,
  offersAddressDesigns = false,
  returnsTransportersToAddressBook = false,
  opensFindAddress = true
} = {}) =>
  choosesCategory
    ? addressCategoryPageOf({
        offersAddressDesigns,
        returnsTransportersToAddressBook,
        opensFindAddress
      })
    : addressTypePage

module.exports = { PRESELECTED_USE_KEY, addressBookAddPageOf }
