const rowsUnderCommodityHeader = (page, header) =>
  page.locator('#commodity-search-results > li').evaluateAll((items, title) => {
    const isHeader = (item) =>
      item.classList.contains('app-commodity-search__row--commodity-header')
    const text = (item) => item.textContent.replace(/\s+/g, ' ').trim()
    const start = items.findIndex(
      (item) => isHeader(item) && text(item) === title
    )
    const rest = items.slice(start + 1)
    const end = rest.findIndex(isHeader)
    return (end === -1 ? rest : rest.slice(0, end)).map(text)
  }, header)

module.exports = { rowsUnderCommodityHeader }
