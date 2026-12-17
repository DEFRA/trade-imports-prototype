const normalised = (value) => (value || '').trim().toLowerCase()

function initTransporterSearch(root) {
  const input = root.querySelector('.app-transporter-page__search-input')
  const button = root.querySelector('.app-transporter-page__search-button')
  const rows = [
    ...document.querySelectorAll(
      '[data-transporter-results] [data-transporter-row]'
    )
  ]

  function filterRows() {
    const query = normalised(input.value)
    rows.forEach((row) => {
      row.hidden =
        Boolean(query) && !normalised(row.dataset.searchText).includes(query)
    })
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
    .querySelectorAll('[data-module="app-transporter-search"]')
    .forEach(initTransporterSearch)
})
