function initFileChooser(root) {
  const input = root.querySelector('.app-upload-documents-card__file-input')
  const status = root.querySelector(
    '.app-upload-documents-card__dropzone-status'
  )
  const hiddenFileName = root.querySelector('[name="attachmentFileName"]')

  function chosenFileName() {
    return input.files.length > 0 ? input.files[0].name : hiddenFileName.value
  }

  function showChosenFile() {
    const fileName = chosenFileName()
    hiddenFileName.value = fileName
    status.textContent = fileName || root.dataset.noFileChosen
    root.classList.toggle(
      'app-upload-documents-card__dropzone--has-file',
      Boolean(fileName)
    )
  }

  function setDragActive(isActive) {
    root.classList.toggle(
      'app-upload-documents-card__dropzone--dragover',
      isActive
    )
  }

  function keepDroppedFiles(files) {
    const dataTransfer = new DataTransfer()
    Array.from(files).forEach((file) => dataTransfer.items.add(file))
    input.files = dataTransfer.files
    showChosenFile()
  }

  root
    .querySelector('[data-choose-file]')
    .addEventListener('click', () => input.click())

  input.addEventListener('change', showChosenFile)

  root.addEventListener('dragenter', (event) => {
    event.preventDefault()
    setDragActive(true)
  })

  root.addEventListener('dragover', (event) => {
    event.preventDefault()
    setDragActive(true)
  })

  root.addEventListener('dragleave', (event) => {
    if (!root.contains(event.relatedTarget)) {
      setDragActive(false)
    }
  })

  root.addEventListener('drop', (event) => {
    event.preventDefault()
    setDragActive(false)
    if (event.dataTransfer.files.length > 0) {
      keepDroppedFiles(event.dataTransfer.files)
    }
  })

  showChosenFile()
}

window.GOVUKPrototypeKit.documentReady(() => {
  document
    .querySelectorAll('[data-module="app-file-upload"]')
    .forEach(initFileChooser)
})
