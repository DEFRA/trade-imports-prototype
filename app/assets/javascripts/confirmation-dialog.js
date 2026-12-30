;(function () {
  document.querySelectorAll('[data-dialog-open]').forEach(function (opener) {
    var dialog = document.getElementById(
      opener.getAttribute('data-dialog-open')
    )
    if (!dialog || typeof dialog.showModal !== 'function') {
      return
    }
    opener.addEventListener('click', function (event) {
      event.preventDefault()
      dialog.showModal()
    })
  })
  document.querySelectorAll('[data-dialog-close]').forEach(function (closer) {
    closer.addEventListener('click', function () {
      closer.closest('dialog').close()
    })
  })
})()
