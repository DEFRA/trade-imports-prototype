const {
  addressBookEntries,
  listedEntries,
  successMessageOf
} = require('./address-book-entries')
const { addressBookListOf } = require('./address-book-list-designs')
const { addressReadOptionsFor, listDesignFor } = require('./design-switches')
const { trimmed } = require('./posted-values')
const { takeBannerChange } = require('./success-banner')
const { linkAddressOf } = require('./page-links')
const { ADDRESS_CATEGORY_QUERY_NAME } = require('./page-subject')

const FIRST_CATEGORY_ID = 'origin-and-consignor'
const TRANSPORTER_CATEGORY_ID = 'transporter'

const TYPES_OF_CATEGORY = {
  'origin-and-consignor': [
    'place-of-origin',
    'consignor',
    'consignor-or-exporter',
    'exporter'
  ],
  'destination-consignee-importer': [
    'consignee',
    'importer',
    'place-of-destination',
    'contact',
    'packer'
  ],
  transporter: ['transporter'],
  branch: ['branch-address']
}

const categoryIdOf = (query) => {
  const requested = trimmed(query[ADDRESS_CATEGORY_QUERY_NAME])
  return Object.hasOwn(TYPES_OF_CATEGORY, requested)
    ? requested
    : FIRST_CATEGORY_ID
}

const belongsToCategory = (entry, categoryId) =>
  entry.types.some((type) => TYPES_OF_CATEGORY[categoryId].includes(type))

const typeItemsOf = (words, categoryId, selectedType) => [
  { value: '', text: words.allTypes, selected: !selectedType },
  ...words.addressTypeOptions
    .filter(
      ({ divider, value }) =>
        !divider && TYPES_OF_CATEGORY[categoryId].includes(value)
    )
    .map(({ value, text }) => ({
      value,
      text,
      selected: selectedType === value
    }))
]

const tabsOf = (words, categoryId, { path, search }) =>
  words.categories.map(({ id, label }) => ({
    id,
    label,
    selected: id === categoryId,
    href: `${path}?${new URLSearchParams({
      [ADDRESS_CATEGORY_QUERY_NAME]: id,
      ...(search ? { search } : {})
    })}`
  }))

const withViewHrefs = (ctx, rows) =>
  rows.map((entry) => ({
    ...entry,
    viewHref: linkAddressOf(ctx, ctx.page.content.text.table.view, {
      query: { addressId: entry.id }
    })
  }))

function tabbedModelOf(ctx, entries) {
  const { page, query } = ctx
  const words = page.content.text
  const categoryId = categoryIdOf(query)
  const { rows, resultsText, pagination } = listedEntries(
    entries.filter((entry) => belongsToCategory(entry, categoryId)),
    query,
    {
      basePath: page.path,
      words,
      extraQuery: { [ADDRESS_CATEGORY_QUERY_NAME]: categoryId }
    }
  )
  const searchText = trimmed(query.search)
  return {
    categoryId,
    categoryHeading: words.categories.find(({ id }) => id === categoryId)
      .heading,
    categoryTabs: tabsOf(words, categoryId, {
      path: page.path,
      search: searchText
    }),
    isTransporterCategory: categoryId === TRANSPORTER_CATEGORY_ID,
    rows: withViewHrefs(ctx, rows),
    resultsText,
    pagination,
    searchText,
    typeItems: typeItemsOf(words, categoryId, trimmed(query.type))
  }
}

function listDesignModelOf(ctx, entries, design) {
  const list = addressBookListOf(entries, {
    design,
    query: ctx.query,
    basePath: ctx.page.path,
    words: ctx.page.content.text
  })
  return {
    listDesign: { ...list, rows: withViewHrefs(ctx, list.rows) },
    searchText: trimmed(ctx.query.search)
  }
}

/**
 * The address book page's hooks.
 * @param {object} [options]
 * @param {function(object): ({ name: string }|undefined)} [options.chosenImportTypeOf] - the import type, given the hook context, that captions the page
 * @param {function(object): ({ href: string, text: string }|undefined)} [options.changeImportTypeLinkOf] - the link, given the hook context, that changes the import type
 * @param {boolean} [options.offersAddressDesigns] - the page follows the session's address designs: the list design it chose in place of the tabs, and the entries merged by the address types design
 */
const addressBookPageOf = ({
  chosenImportTypeOf = () => undefined,
  changeImportTypeLinkOf = () => undefined,
  offersAddressDesigns = false
} = {}) => ({
  get(ctx, model) {
    const words = ctx.page.content.text
    const entries = addressBookEntries(
      ctx.data,
      words,
      addressReadOptionsFor(ctx.data, { offersAddressDesigns })
    )
    const listDesign = listDesignFor(ctx.data, { offersAddressDesigns })
    const change = takeBannerChange(ctx.data, 'addressBookSuccessMessage')
    Object.assign(
      model,
      listDesign
        ? listDesignModelOf(ctx, entries, listDesign)
        : tabbedModelOf(ctx, entries),
      {
        addAddressHref: linkAddressOf(ctx, words.addAddress),
        successMessage: change ? successMessageOf(words, change) : '',
        typeCaption: chosenImportTypeOf(ctx)?.name,
        changeImportType: changeImportTypeLinkOf(ctx)
      }
    )
  }
})

module.exports = { addressBookPageOf }
