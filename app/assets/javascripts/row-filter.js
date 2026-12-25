const normalised = (value) => (value || '').trim().toLowerCase()

function initRowFilter(root) {
  const input = root.querySelector('[data-row-filter-input]')
  const button = root.querySelector('[data-row-filter-button]')
  const rows = [
    ...document.querySelectorAll(
      '[data-row-filter-results] [data-row-filter-row]'
    )
  ]

  const visibleCount = document.querySelector('[data-row-filter-visible]')

  const isExcluded = (row) => row.hasAttribute('data-row-filter-excluded')

  const matchesQuery = (row, query) =>
    !query || normalised(row.dataset.searchText).includes(query)

  function filterRows() {
    const query = normalised(input.value)
    rows.forEach((row) => {
      row.hidden = isExcluded(row) || !matchesQuery(row, query)
    })
    if (visibleCount) {
      visibleCount.textContent = rows.filter((row) => !row.hidden).length
    }
  }

  input.addEventListener('input', filterRows)
  button.addEventListener('click', () => {
    filterRows()
    input.focus()
  })
  filterRows()
}

window.GOVUKPrototypeKit.documentReady(() => {
  document
    .querySelectorAll('[data-module="app-row-filter"]')
    .forEach(initRowFilter)
})
