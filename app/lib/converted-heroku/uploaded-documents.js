const { listedAnswer, trimmed } = require('./posted-values')
const { optionLabelOf } = require('./option-label')
const { isRealDate } = require('./real-date')

const MAXIMUM_DOCUMENTS = 15

const withDocumentLimit = (text) => text.replace('{limit}', MAXIMUM_DOCUMENTS)

const documentTypeOptionsOf = (words) => words.documentTypes.options

/**
 * Tells whether a document type is a health certificate, under either of its types.
 * @param {string} documentType
 * @returns {boolean}
 */
const isCertificateDocumentType = (documentType) =>
  ['itahc', 'health-certificate'].includes(documentType)

/**
 * Gives the label a document is shown under: its type's option text, else,
 * for a certificate type the options do not list, the text of the certificate
 * type they do list, else the type itself.
 * @param {{value: string, text: string}[]} typeOptions the journey's document type options
 * @param {string} documentType
 * @returns {string}
 */
function documentTypeLabelOf(typeOptions, documentType) {
  const resolvedDocumentType =
    typeOptions.find(({ value }) => value === documentType)?.value ??
    typeOptions.find(
      ({ value }) =>
        isCertificateDocumentType(documentType) &&
        isCertificateDocumentType(value)
    )?.value ??
    documentType
  return optionLabelOf(typeOptions, resolvedDocumentType)
}

const documentsOf = (data) => data.uploadedDocuments ?? []

const findDocument = (data, documentId) =>
  documentsOf(data).find(({ id }) => id === documentId)

const isAnythingEntered = (body) =>
  [
    'documentReference',
    'documentType',
    'dateOfIssue',
    'attachmentFileName'
  ].some((field) => trimmed(body[field]) !== '')

const postedDocumentOf = (ctx, typeOptions) => ({
  documentReference: trimmed(ctx.body.documentReference),
  documentType:
    listedAnswer(ctx, { field: 'documentType', options: typeOptions }) ?? '',
  dateOfIssue: trimmed(ctx.body.dateOfIssue),
  attachmentFileName: trimmed(ctx.body.attachmentFileName)
})

const errorAt = (text, href) => ({ text, href })

function dateErrorOf(values, words) {
  if (!values.dateOfIssue) {
    return errorAt(words.errors.dateMissing, '#date-of-issue')
  }
  return isRealDate(values.dateOfIssue)
    ? null
    : errorAt(words.errors.dateInvalid, '#date-of-issue')
}

function documentErrors(data, values, words) {
  if (documentsOf(data).length >= MAXIMUM_DOCUMENTS) {
    return {
      attachment: errorAt(withDocumentLimit(words.errors.limit), '#attachment')
    }
  }
  const errors = {
    documentReference: values.documentReference
      ? null
      : errorAt(words.errors.reference, '#document-reference'),
    documentType: values.documentType
      ? null
      : errorAt(words.errors.type, '#document-type'),
    dateOfIssue: dateErrorOf(values, words),
    attachment: values.attachmentFileName
      ? null
      : errorAt(words.errors.attachment, '#attachment')
  }
  return Object.fromEntries(
    Object.entries(errors).filter(([, error]) => error !== null)
  )
}

function addDocument(data, values, typeOptions) {
  const documents = documentsOf(data)
  const type = typeOptions.find(({ value }) => value === values.documentType)
  data.uploadedDocuments = [
    ...documents,
    {
      id: `doc-${Date.now()}-${documents.length + 1}`,
      documentReference: values.documentReference,
      documentType: values.documentType,
      documentTypeLabel: type.text,
      dateOfIssue: values.dateOfIssue,
      fileName: values.attachmentFileName,
      virusStatus: 'uploading',
      addedAt: Date.now()
    }
  ]
}

function removeDocument(data, documentId) {
  if (!findDocument(data, documentId)) {
    return false
  }
  data.uploadedDocuments = documentsOf(data).filter(
    ({ id }) => id !== documentId
  )
  return true
}

/**
 * Removes the document from the notification and, when it was there, logs
 * the removal once with the document id and the notification reference.
 * Returns whether a document was removed.
 */
function removeDocumentAndLog(ctx, documentId) {
  const removed = removeDocument(ctx.data, documentId)
  if (removed) {
    console.info('Document removed from the notification', {
      journeyId: ctx.journey.id,
      pageId: ctx.page.id,
      documentId,
      reference: ctx.data.notificationReference
    })
  }
  return removed
}

function markVirusCheckPassed(data, documentId) {
  const document = findDocument(data, documentId)
  if (document?.virusStatus === 'uploading') {
    document.virusStatus = 'passed'
  }
  return document
}

function documentsWithStatus(data, statusWords) {
  const statusTagClasses = {
    uploading: 'govuk-tag--blue',
    passed: 'govuk-tag--green'
  }
  return documentsOf(data).map((document) => ({
    ...document,
    statusText: statusWords[document.virusStatus],
    statusClass: statusTagClasses[document.virusStatus]
  }))
}

module.exports = {
  documentTypeOptionsOf,
  documentTypeLabelOf,
  isCertificateDocumentType,
  withDocumentLimit,
  isAnythingEntered,
  postedDocumentOf,
  documentErrors,
  addDocument,
  removeDocumentAndLog,
  findDocument,
  markVirusCheckPassed,
  documentsWithStatus
}
