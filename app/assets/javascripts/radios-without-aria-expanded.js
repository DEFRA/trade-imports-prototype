function keepWithoutAriaExpanded(radio) {
  const removeAriaExpanded = () => radio.removeAttribute('aria-expanded')
  new MutationObserver(removeAriaExpanded).observe(radio, {
    attributes: true,
    attributeFilter: ['aria-expanded']
  })
  removeAriaExpanded()
}

window.GOVUKPrototypeKit.documentReady(() => {
  document
    .querySelectorAll('.govuk-radios__input')
    .forEach(keepWithoutAriaExpanded)
})
