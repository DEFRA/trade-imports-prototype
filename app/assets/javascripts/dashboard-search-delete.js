function initDashboardSearchDelete(deleteButton) {
  const input = deleteButton
    .closest('form')
    .querySelector('input[name="search"]')
  const clearHref = deleteButton.dataset.clearHref

  input.addEventListener('input', () => {
    deleteButton.hidden = input.value === '' && !clearHref
  })

  deleteButton.addEventListener('click', () => {
    if (clearHref) {
      window.location.href = clearHref
      return
    }
    input.value = ''
    deleteButton.hidden = true
    input.focus()
  })
}

window.GOVUKPrototypeKit.documentReady(() => {
  document
    .querySelectorAll('[data-module="app-dashboard-search-delete"]')
    .forEach(initDashboardSearchDelete)
})
