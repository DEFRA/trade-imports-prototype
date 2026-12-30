const { jsonIn, rankedMatches, wireSearchBox } = window.appSearchResults

function showPrefix(prefixes, country) {
  const prefixElement = document.getElementById('region-of-origin-code-prefix')
  if (prefixElement) {
    prefixElement.textContent = prefixes[country] || ''
  }
}

function initCountrySearch(root) {
  const countryOptions = jsonIn(root, '.app-country-search__data')
  const prefixes = jsonIn(root, '.app-country-search__prefixes')
  const input = root.querySelector('.app-search__input')
  const status = root.querySelector('.app-country-search__status')
  const valueInput = root.querySelector('.app-country-search__value')
  const { noResults, selected, resultsOne, resultsMany } = root.dataset

  let selectedCountry = valueInput.value
  if (selectedCountry) {
    input.value = selectedCountry
    showPrefix(prefixes, selectedCountry)
  }

  function updateValue(country) {
    selectedCountry = country
    valueInput.value = country
    input.value = country
    showPrefix(prefixes, country)
  }

  const { closeResults } = wireSearchBox({
    input,
    button: root.querySelector('.app-search__button'),
    resultsList: root.querySelector('.app-search__results'),
    searchBox: root.querySelector('.app-search'),
    status,
    texts: { noResults, resultsOne, resultsMany },
    matchesFor: (query) => rankedMatches(countryOptions, query),
    rowText: (option) => option.label,
    isSelected: (option) => selectedCountry === option.value,
    onChoose: (option) => {
      updateValue(option.value)
      closeResults()
      status.textContent = selected.replace('{country}', option.value)
    },
    onInput: () => {
      if (input.value !== selectedCountry) {
        selectedCountry = ''
        valueInput.value = ''
        showPrefix(prefixes, '')
      }
    },
    onBlur: () => {
      if (selectedCountry && input.value !== selectedCountry) {
        input.value = selectedCountry
      }
    }
  })

  root.closest('form').addEventListener('submit', () => {
    if (selectedCountry) {
      return
    }
    const typed = input.value.trim().toLowerCase()
    const exactMatch = countryOptions.find(
      (option) =>
        option.value.toLowerCase() === typed ||
        option.label.toLowerCase() === typed
    )
    if (exactMatch) {
      updateValue(exactMatch.value)
    }
  })
}

window.GOVUKPrototypeKit.documentReady(() => {
  document
    .querySelectorAll('[data-module="app-country-search"]')
    .forEach(initCountrySearch)
})
