function announce(status, message) {
  status.textContent = ''
  window.setTimeout(() => {
    status.textContent = message
  }, 50)
}

function initCopyTextButton(button) {
  const label = button.querySelector('[data-copy-button-text]')
  const defaultLabel = label.textContent
  const status = button
    .closest('[data-module="app-copy-text"]')
    .querySelector('[data-copy-status]')
  const copiedLabelTime = 3000
  let resetTimer = null

  button.hidden = false
  button.addEventListener('click', async () => {
    try {
      await navigator.clipboard.writeText(button.dataset.copyText)
    } catch {
      announce(status, button.dataset.copyFailed)
      return
    }
    label.textContent = button.dataset.copiedLabel
    announce(status, button.dataset.copiedStatus)
    window.clearTimeout(resetTimer)
    resetTimer = window.setTimeout(() => {
      label.textContent = defaultLabel
    }, copiedLabelTime)
  })
}

window.GOVUKPrototypeKit.documentReady(() => {
  if (!navigator.clipboard?.writeText) {
    return
  }
  document
    .querySelectorAll('[data-module="app-copy-text"] [data-copy-text]')
    .forEach(initCopyTextButton)
})
