function patchDatePickerLayout(root) {
  const dialog = root.querySelector('.moj-datepicker__dialog')
  if (!dialog || dialog.dataset.layoutPatchApplied) {
    return
  }
  dialog.dataset.layoutPatchApplied = 'true'

  const clearOverlayPosition = () => {
    dialog.style.top = ''
    dialog.style.right = ''
  }
  clearOverlayPosition()

  new MutationObserver(() => {
    if (dialog.classList.contains('moj-datepicker__dialog--open')) {
      clearOverlayPosition()
    }
  }).observe(dialog, {
    attributes: true,
    attributeFilter: ['class', 'hidden']
  })
}

function initArrivalDatePickerLayout() {
  document
    .querySelectorAll('.app-arrival-details-page__date .moj-datepicker')
    .forEach(patchDatePickerLayout)
}

window.GOVUKPrototypeKit.documentReady(initArrivalDatePickerLayout)
