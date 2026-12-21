const {
  addressBookEntries,
  listedEntries,
  successMessageOf
} = require('./address-book-entries')
const { trimmed } = require('./posted-values')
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

function takeBannerChange(data) {
  const change = data.addressBookSuccessMessage
  data.addressBookSuccessMessage = null
  return change
}

/**
 * The address book page's hooks.
 * @param {object} [options]
 * @param {function(object): ({ name: string }|undefined)} [options.chosenImportTypeOf] - the import type, given the hook context, that captions the page
 * @param {function(object): ({ href: string, text: string }|undefined)} [options.changeImportTypeLinkOf] - the link, given the hook context, that changes the import type
 */
const addressBookPageOf = ({
  chosenImportTypeOf = () => undefined,
  changeImportTypeLinkOf = () => undefined
} = {}) => ({
  get(ctx, model) {
    const { page, query } = ctx
    const words = page.content.text
    const categoryId = categoryIdOf(query)
    const { rows, resultsText, pagination } = listedEntries(
      addressBookEntries(ctx.data, words).filter((entry) =>
        belongsToCategory(entry, categoryId)
      ),
      query,
      {
        basePath: page.path,
        words,
        extraQuery: { [ADDRESS_CATEGORY_QUERY_NAME]: categoryId }
      }
    )
    const change = takeBannerChange(ctx.data)
    const searchText = trimmed(query.search)
    Object.assign(model, {
      categoryId,
      categoryHeading: words.categories.find(({ id }) => id === categoryId)
        .heading,
      categoryTabs: tabsOf(words, categoryId, {
        path: page.path,
        search: searchText
      }),
      isTransporterCategory: categoryId === TRANSPORTER_CATEGORY_ID,
      rows: rows.map((entry) => ({
        ...entry,
        viewHref: linkAddressOf(ctx, words.table.view, {
          query: { addressId: entry.id }
        })
      })),
      resultsText,
      pagination,
      searchText,
      typeItems: typeItemsOf(words, categoryId, trimmed(query.type)),
      addAddressHref: linkAddressOf(ctx, words.addAddress),
      successMessage: change ? successMessageOf(words, change) : '',
      typeCaption: chosenImportTypeOf(ctx)?.name,
      changeImportType: changeImportTypeLinkOf(ctx)
    })
  }
})

module.exports = { addressBookPageOf }
