const { addressCategoryNamed } = require('./address-categories')
const { addressOfPage } = require('./journey-pages')
const { errorListOf, refusal } = require('./page-errors')
const { listedAnswer } = require('./posted-values')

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

function firstPageOfCategory(journey, category) {
  if (category.addsTransporter) {
    return addressOfPage(journey, 'transporter-add')
  }
  return addressOfPage(
    journey,
    category.findsByPostcode ? 'find-address' : 'address-book-lookup'
  )
}

const addressCategoryPage = {
  getOnError: true,

  load(ctx) {
    Object.assign(ctx.data, {
      addressBookAddressCategory: null,
      addressBookAddressType: null,
      foundAddress: null
    })
  },

  get(ctx, model) {
    const errors = model.errors ?? {}
    Object.assign(model, {
      errors,
      errorList: errorListOf(errors),
      choice: {
        name: 'addressCategory',
        idPrefix: 'address-category',
        items: radioItemsOf(
          ctx.page.content.text.categoryOptions,
          model.values?.addressCategory
        )
      }
    })
  },

  validate(ctx) {
    const words = ctx.page.content.text
    const addressCategory = listedAnswer(ctx, {
      field: 'addressCategory',
      options: words.categoryOptions
    })
    return addressCategory
      ? { ok: true, value: { addressCategory } }
      : refusal({
          errors: {
            addressCategory: {
              text: words.errors.addressCategory,
              href: '#address-category'
            }
          },
          values: {}
        })
  },

  process(ctx, { addressCategory }) {
    const category = addressCategoryNamed(addressCategory)
    Object.assign(ctx.data, {
      addressBookAddressCategory: category.value,
      addressBookAddressType: category.defaultAddressType
    })
    return { redirect: firstPageOfCategory(ctx.journey, category) }
  }
}

/**
 * The address book's add page: with `choosesCategory`, the visitor chooses a
 * category of address, which decides the pages that follow; otherwise one
 * address type.
 */
const addressBookAddPageOf = ({ choosesCategory = false } = {}) =>
  choosesCategory ? addressCategoryPage : addressTypePage

module.exports = { addressBookAddPageOf }
