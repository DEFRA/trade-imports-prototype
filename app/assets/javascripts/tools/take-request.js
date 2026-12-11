;(function () {
  var status = document.querySelector('[data-take-status]')

  function showCopied() {
    status.textContent = 'The take request was copied.'
  }

  function showCopyFailed(request) {
    status.textContent =
      'The take request could not be copied. Copy it by hand: '
    var text = document.createElement('code')
    text.textContent = request
    status.appendChild(text)
  }

  async function copy(request) {
    try {
      await navigator.clipboard.writeText(request)
      showCopied()
    } catch (error) {
      console.warn('Could not copy the take request', error)
      showCopyFailed(request)
    }
  }

  document
    .querySelectorAll('[data-module="take-request"]')
    .forEach(function (button) {
      button.addEventListener('click', function () {
        copy(button.dataset.takeRequest)
      })
    })
})()
