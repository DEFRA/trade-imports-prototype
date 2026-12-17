function syncRevealsWithCheckedReason(radios) {
  radios.forEach((radio) => {
    const conditional = document.getElementById(
      radio.getAttribute('data-aria-controls')
    )
    if (!conditional) {
      return
    }
    const hint = radio
      .closest('.govuk-radios__item')
      .querySelector('.govuk-radios__hint')
    conditional.classList.toggle(
      'govuk-radios__conditional--hidden',
      !radio.checked
    )
    conditional.setAttribute('aria-hidden', radio.checked ? 'false' : 'true')
    if (hint) {
      hint.hidden = radio.checked
    }
  })
}

function initReasonForImport(form) {
  const radios = [...form.querySelectorAll('input[name="importReason"]')]
  radios.forEach((radio) =>
    radio.addEventListener('change', () => syncRevealsWithCheckedReason(radios))
  )
  syncRevealsWithCheckedReason(radios)
}

window.GOVUKPrototypeKit.documentReady(() => {
  document
    .querySelectorAll('.app-reason-for-import-form')
    .forEach(initReasonForImport)
})
