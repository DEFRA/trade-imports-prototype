function enhanceSelect(select) {
  const { minLength, showAllValues, autoSelect, placeholder, noResults } =
    select.dataset
  window.accessibleAutocomplete.enhanceSelectElement({
    selectElement: select,
    minLength: Number(minLength || 0),
    showAllValues: showAllValues === 'true',
    autoselect: autoSelect === 'true',
    placeholder: placeholder || '',
    ...(select.value === '' ? { defaultValue: '' } : {}),
    tNoResults: () => noResults || 'No results found'
  })
}

window.GOVUKPrototypeKit.documentReady(() => {
  document
    .querySelectorAll('select[data-module="app-accessible-autocomplete"]')
    .forEach(enhanceSelect)
})
