let usingKeyboard = false

const isKeyboardNavigationKey = (key) =>
  ['Tab', 'Enter', ' ', 'Escape'].includes(key) || key.startsWith('Arrow')

const suppressesMouseFocus = (target) =>
  !usingKeyboard &&
  target instanceof HTMLElement &&
  target.closest('.app-arrival-details-page__date .moj-datepicker') &&
  target.matches('button')

function initArrivalDatePickerFocus() {
  document.addEventListener(
    'keydown',
    (event) => {
      usingKeyboard = usingKeyboard || isKeyboardNavigationKey(event.key)
    },
    true
  )
  for (const pointerEvent of ['mousedown', 'touchstart']) {
    document.addEventListener(
      pointerEvent,
      () => {
        usingKeyboard = false
      },
      true
    )
  }

  document.addEventListener('focusin', ({ target }) => {
    if (!suppressesMouseFocus(target)) {
      return
    }
    window.requestAnimationFrame(() => {
      if (document.activeElement === target) {
        target.blur()
      }
    })
  })
}

window.GOVUKPrototypeKit.documentReady(initArrivalDatePickerFocus)
