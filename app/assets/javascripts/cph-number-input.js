const MAX_LENGTH_OF_PART = { county: 2, parish: 3, holding: 4 }

const partOf = (input) =>
  /cphNumber-(county|parish|holding)$/.exec(input.name)?.[1]

const digitsOnly = (value) => String(value ?? '').replace(/\D/g, '')

function fillFrom(inputs, startIndex, digits) {
  let remaining = digits
  let lastFilledIndex = startIndex
  for (let index = startIndex; index < inputs.length && remaining; index++) {
    const maxLength = MAX_LENGTH_OF_PART[partOf(inputs[index])]
    inputs[index].value = remaining.slice(0, maxLength)
    remaining = remaining.slice(maxLength)
    lastFilledIndex = index
  }
  return lastFilledIndex
}

function initCphNumberInput(root) {
  const inputs = [...root.querySelectorAll('input')].filter(partOf)

  inputs.forEach((input, index) => {
    const maxLength = MAX_LENGTH_OF_PART[partOf(input)]

    input.addEventListener('input', () => {
      input.value = digitsOnly(input.value).slice(0, maxLength)
      if (input.value.length >= maxLength && index < inputs.length - 1) {
        inputs[index + 1].focus()
      }
    })

    input.addEventListener('keydown', (event) => {
      if (event.key === 'Backspace' && !input.value && index > 0) {
        event.preventDefault()
        const previous = inputs[index - 1]
        previous.value = previous.value.slice(0, -1)
        previous.focus()
      }
    })

    input.addEventListener('paste', (event) => {
      const pasted = digitsOnly(event.clipboardData?.getData('text'))
      if (!pasted) {
        return
      }
      event.preventDefault()
      const lastFilledIndex = fillFrom(inputs, index, pasted)
      inputs[lastFilledIndex].focus()
    })
  })
}

window.GOVUKPrototypeKit.documentReady(() => {
  document
    .querySelectorAll('[data-module="app-cph-number-input"]')
    .forEach(initCphNumberInput)
})
