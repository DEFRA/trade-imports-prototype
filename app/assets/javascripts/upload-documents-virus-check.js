const VIRUS_CHECK_DELAY_MS = 2500

function showCheckPassed(tag, virusStatus) {
  if (virusStatus !== 'passed') {
    return
  }
  tag.textContent = tag.dataset.completedText
  tag.classList.remove('govuk-tag--blue')
  tag.classList.add('govuk-tag--green')
  tag.dataset.virusStatus = 'passed'
}

function completeVirusCheck(virusCheckAddress, tag) {
  const documentId = encodeURIComponent(tag.dataset.documentId)
  return fetch(`${virusCheckAddress}/${documentId}`, {
    method: 'POST',
    headers: { Accept: 'application/json' }
  })
    .then((response) => response.json())
    .then(({ virusStatus }) => showCheckPassed(tag, virusStatus))
    .catch((err) => console.error('Virus check failed', err))
}

function checkUploadingDocuments(results) {
  results.querySelectorAll('[data-virus-status="uploading"]').forEach((tag) => {
    window.setTimeout(
      () => completeVirusCheck(results.dataset.virusCheckAddress, tag),
      VIRUS_CHECK_DELAY_MS
    )
  })
}

window.GOVUKPrototypeKit.documentReady(() => {
  document
    .querySelectorAll('[data-virus-check-address]')
    .forEach(checkUploadingDocuments)
})
