;(function () {
  var dialog = document.getElementById('delete-dialog')
  var openButton = document.getElementById('delete-open')
  var cancelButton = document.getElementById('delete-cancel')
  openButton.addEventListener('click', function () {
    dialog.showModal()
  })
  cancelButton.addEventListener('click', function () {
    dialog.close()
  })
})()
