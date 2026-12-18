const revealIdOf = (radio) =>
  radio.getAttribute('aria-controls') ??
  radio.getAttribute('data-aria-controls')

function syncRevealsWithCheckedRadio(radios) {
  radios.forEach((radio) => {
    const conditional = document.getElementById(revealIdOf(radio))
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

function initRadioReveal(form) {
  const radios = [
    ...form.querySelectorAll('input[aria-controls], input[data-aria-controls]')
  ]
  radios.forEach((radio) =>
    radio.addEventListener('change', () => syncRevealsWithCheckedRadio(radios))
  )
  syncRevealsWithCheckedRadio(radios)
}

window.GOVUKPrototypeKit.documentReady(() => {
  document
    .querySelectorAll('[data-module="app-radio-reveal"]')
    .forEach(initRadioReveal)
})
