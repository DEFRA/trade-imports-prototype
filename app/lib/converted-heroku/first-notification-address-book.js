const {
  addressBookEntries,
  listedEntries,
  successMessageOf
} = require('./address-book-entries')
const { addressOfPage } = require('./journey-pages')
const { trimmed } = require('./posted-values')

function takeBannerChange(data) {
  const change = data.addressBookSuccessMessage
  data.addressBookSuccessMessage = null
  return change
}

const firstNotificationAddressBookPage = {
  get(ctx, model) {
    const { journey, page, query } = ctx
    const words = page.content.text
    const { rows, resultsText, pagination } = listedEntries(
      addressBookEntries(ctx.data, words),
      query,
      { basePath: page.path, words }
    )
    const selectedType = trimmed(query.type)
    const change = takeBannerChange(ctx.data)
    Object.assign(model, {
      rows: rows.map((entry) => ({
        ...entry,
        viewHref: addressOfPage(journey, 'address-book-view', {
          addressId: entry.id
        })
      })),
      resultsText,
      pagination,
      searchText: trimmed(query.search),
      typeItems: [
        { value: '', text: words.selectOne, selected: !selectedType },
        ...words.addressTypeOptions
          .filter(({ divider }) => !divider)
          .map(({ value, text }) => ({
            value,
            text,
            selected: selectedType === value
          }))
      ],
      addAddressHref: addressOfPage(journey, 'address-book-add'),
      successMessage: change ? successMessageOf(words, change) : ''
    })
  }
}

module.exports = { firstNotificationAddressBookPage }
