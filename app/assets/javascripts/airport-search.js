function initAirportSearch(root) {
  const { jsonIn, rankedMatches, wireSearchBox } = window.appSearchResults
  const ports = jsonIn(root, '.app-airport-search__data', []).map((port) => ({
    value: port,
    label: port
  }))
  const input = root.querySelector('.app-search__input')
  const status = root.querySelector('.app-airport-search__status')
  const valueInput = root.querySelector('.app-airport-search__value')
  const { noResults, selected, resultsOne, resultsMany } = root.dataset

  let selectedPort = valueInput.value
  if (selectedPort) {
    input.value = selectedPort
  }

  const { closeResults } = wireSearchBox({
    input,
    button: root.querySelector('.app-search__button'),
    resultsList: root.querySelector('.app-search__results'),
    searchBox: root.querySelector('.app-search'),
    status,
    texts: { noResults, resultsOne, resultsMany },
    matchesFor: (query) => rankedMatches(ports, query),
    rowText: (port) => port.label,
    isSelected: (port) => selectedPort === port.value,
    onChoose: (port) => {
      selectedPort = port.value
      valueInput.value = port.value
      input.value = port.value
      closeResults()
      status.textContent = selected.replace('{port}', port.value)
    },
    onInput: () => {
      if (input.value !== selectedPort) {
        selectedPort = ''
        valueInput.value = ''
      }
    },
    onBlur: () => {
      if (selectedPort && input.value !== selectedPort) {
        input.value = selectedPort
      }
    }
  })
}

window.GOVUKPrototypeKit.documentReady(() => {
  document
    .querySelectorAll('[data-module="app-airport-search"]')
    .forEach(initAirportSearch)
})
