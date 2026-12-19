// Copy buttons: <button data-copy-text="..." data-copy-name="..." hidden>.
//
// - The buttons start hidden and are only shown when the browser can copy, so
//   nobody is offered a button that does nothing. The text stays on the page
//   to select and copy by hand.
// - After copying, the button reads "Copied" for a few seconds and the result
//   is announced to screen readers through the [data-copy-status] live region.
// - Focus stays on the button.

const COPIED_MESSAGE_TIME = 3000

function copyWithSelection (text) {
  const field = document.createElement('textarea')
  field.value = text
  field.setAttribute('readonly', '')
  field.style.position = 'fixed'
  field.style.top = '-1000px'
  document.body.appendChild(field)
  field.select()

  let copied = false
  try {
    copied = document.execCommand('copy')
  } catch (error) {
    copied = false
  }

  document.body.removeChild(field)
  return copied
}

async function copyText (text) {
  if (navigator.clipboard && navigator.clipboard.writeText) {
    try {
      await navigator.clipboard.writeText(text)
      return true
    } catch (error) {
      // Fall through to the older way of copying
    }
  }

  return copyWithSelection(text)
}

function announce (button, message) {
  const section = button.closest('section') || document
  const status = section.querySelector('[data-copy-status]') || document.querySelector('[data-copy-status]')

  if (!status) {
    return
  }

  // Clear first so the same message is announced again on a second press
  status.textContent = ''
  window.setTimeout(() => {
    status.textContent = message
  }, 50)
}

function initCopyTextButtons () {
  const canCopy = Boolean(
    (navigator.clipboard && navigator.clipboard.writeText) ||
    (document.queryCommandSupported && document.queryCommandSupported('copy'))
  )

  if (!canCopy) {
    return
  }

  document.querySelectorAll('[data-copy-text]').forEach((button) => {
    const label = button.querySelector('[data-copy-button-text]')
    const defaultLabel = label ? label.textContent : ''
    const name = button.getAttribute('data-copy-name') || 'Text'
    let resetTimer = null

    button.hidden = false

    button.addEventListener('click', async () => {
      const text = button.getAttribute('data-copy-text')

      if (!text) {
        return
      }

      const copied = await copyText(text)

      if (!copied) {
        announce(button, `${name} could not be copied. Select the text and copy it instead.`)
        return
      }

      if (label) {
        label.textContent = 'Copied'
      }
      announce(button, `${name} copied`)

      window.clearTimeout(resetTimer)
      resetTimer = window.setTimeout(() => {
        if (label) {
          label.textContent = defaultLabel
        }
      }, COPIED_MESSAGE_TIME)
    })
  })
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', initCopyTextButtons)
} else {
  initCopyTextButtons()
}
