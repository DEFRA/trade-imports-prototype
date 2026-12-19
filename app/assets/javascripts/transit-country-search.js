function initTransitCountrySearch(root) {
  const { escapeHtml, jsonIn, rankedMatches, wireSearchBox } =
    window.appSearchResults
  const maxCountries = 12
  const countryOptions = jsonIn(root, '.app-transit-country-search__data', [])
  const input = root.querySelector('.app-search__input')
  const button = root.querySelector('.app-search__button')
  const status = root.querySelector('.app-transit-country-search__status')
  const valueInput = root.querySelector('.app-transit-country-search__value')
  const summaryPanel = root.querySelector(
    '.app-transit-countries-page__summary'
  )
  const selectedRows = root.querySelector(
    '.app-transit-country-search__selected-rows'
  )
  const {
    noResults,
    resultsOne,
    resultsMany,
    added,
    removed,
    limitReached,
    remove
  } = root.dataset

  let selectedCountries = jsonIn(
    root,
    '.app-transit-country-search__initial',
    []
  )

  const isAtMaxCountries = () => selectedCountries.length >= maxCountries

  const announce = (message) => {
    status.textContent = message
  }

  const announceLimitReached = () =>
    announce(limitReached.replace('{limit}', maxCountries))

  function clearSearch() {
    input.value = ''
    closeResults()
  }

  function renderSelectedTable() {
    const hasSelections = selectedCountries.length > 0
    summaryPanel.hidden = !hasSelections
    summaryPanel.classList.toggle(
      'app-transit-countries-page__summary--empty',
      !hasSelections
    )
    selectedRows.innerHTML = selectedCountries
      .map(
        (country) => `
      <div class="app-transit-countries-page__summary-row" data-transit-country="${escapeHtml(country)}">
        <div class="app-transit-countries-page__summary-value">${escapeHtml(country)}</div>
        <div class="app-transit-countries-page__summary-action">
          <a class="govuk-link app-transit-country-search__remove-country" href="#">${escapeHtml(remove)}</a>
        </div>
      </div>`
      )
      .join('')
    const atMax = isAtMaxCountries()
    input.disabled = atMax
    button.disabled = atMax
    if (atMax) {
      clearSearch()
    }
  }

  function syncValueInput() {
    valueInput.value = JSON.stringify(selectedCountries)
  }

  function addCountry(country) {
    if (!country || selectedCountries.includes(country)) {
      return
    }
    if (isAtMaxCountries()) {
      announceLimitReached()
      return
    }
    selectedCountries = [...selectedCountries, country].sort((left, right) =>
      left.localeCompare(right)
    )
    clearSearch()
    renderSelectedTable()
    syncValueInput()
    announce(added.replace('{country}', country))
    input.focus()
  }

  function removeCountry(country) {
    selectedCountries = selectedCountries.filter((item) => item !== country)
    renderSelectedTable()
    syncValueInput()
    announce(removed.replace('{country}', country))
  }

  const { closeResults } = wireSearchBox({
    input,
    button,
    resultsList: root.querySelector('.app-search__results'),
    searchBox: root.querySelector('.app-search'),
    status,
    texts: { noResults, resultsOne, resultsMany },
    matchesFor: (query) =>
      rankedMatches(
        countryOptions.filter(
          ({ value }) => !selectedCountries.includes(value)
        ),
        query
      ),
    rowText: (option) => option.label,
    onChoose: (option) => addCountry(option.value),
    isLocked: isAtMaxCountries,
    onLocked: announceLimitReached
  })

  selectedRows.addEventListener('click', (event) => {
    const removeLink = event.target.closest(
      '.app-transit-country-search__remove-country'
    )
    if (!removeLink) {
      return
    }
    event.preventDefault()
    removeCountry(
      removeLink
        .closest('[data-transit-country]')
        .getAttribute('data-transit-country')
    )
  })

  document.addEventListener('pointerdown', (event) => {
    if (!root.contains(event.target)) {
      closeResults()
    }
  })

  syncValueInput()
  renderSelectedTable()
}

window.GOVUKPrototypeKit.documentReady(() => {
  document
    .querySelectorAll('[data-module="app-transit-country-search"]')
    .forEach(initTransitCountrySearch)
})
