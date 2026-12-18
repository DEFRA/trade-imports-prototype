const { jsonIn, rankedMatches, wireSearchBox } = window.appSearchResults

function showManualFields(form) {
  form
    .querySelector('.app-address-book-lookup-page__manual')
    .classList.remove('app-address-book-lookup-page__manual--hidden')
  form
    .querySelector('.app-address-book-lookup-page__manual-link')
    .classList.add('app-address-book-lookup-page__manual-link--hidden')
  form
    .querySelector('.app-address-book-lookup-page__manual-toggle')
    .setAttribute('aria-expanded', 'true')
}

function fillManualFields(form, manual) {
  form.querySelectorAll('[data-manual-field]').forEach((element) => {
    element.value = manual[element.dataset.manualField] ?? ''
  })
}

function initAddressLookupSearch(root) {
  const options = jsonIn(root, '.app-address-lookup-search__data')
  const form = root.closest('form')
  const input = root.querySelector('.app-search__input')
  const status = root.querySelector('.app-address-lookup-search__status')
  const { noResults, selected, resultsOne, resultsMany } = root.dataset

  const { closeResults } = wireSearchBox({
    input,
    button: root.querySelector('.app-search__button'),
    resultsList: root.querySelector('.app-search__results'),
    searchBox: root.querySelector('.app-search'),
    status,
    texts: { noResults, resultsOne, resultsMany },
    matchesFor: (query) => rankedMatches(options, query),
    rowText: (option) => option.label,
    onChoose: (option) => {
      input.value = option.label
      fillManualFields(form, option.manual)
      showManualFields(form)
      closeResults()
      status.textContent = selected.replace(
        '{name}',
        option.manual.nameOrOrganisation
      )
    }
  })

  form
    .querySelector('.app-address-book-lookup-page__manual-toggle')
    .addEventListener('click', () => {
      showManualFields(form)
      form.querySelector('[data-manual-field="nameOrOrganisation"]').focus()
    })
}

window.GOVUKPrototypeKit.documentReady(() => {
  document
    .querySelectorAll('[data-module="app-address-lookup-search"]')
    .forEach(initAddressLookupSearch)
})
