const { addressOfPage } = require('./journey-pages')
const { DOCUMENT_ID_QUERY_NAME, requestedValue } = require('./page-subject')
const { findDocument, removeDocumentAndLog } = require('./uploaded-documents')

const uploadDocumentsAddressOf = (ctx) =>
  addressOfPage(ctx.journey, 'upload-documents')

function requestedDocument(ctx) {
  const documentId = requestedValue(ctx, DOCUMENT_ID_QUERY_NAME)
  return { documentId, document: findDocument(ctx.data, documentId) }
}

function redirectForUnknownDocument(ctx, documentId) {
  console.warn('Document not found, redirected to upload documents', {
    journeyId: ctx.journey.id,
    pageId: ctx.page.id,
    documentId
  })
  return { redirect: uploadDocumentsAddressOf(ctx) }
}

const deleteDocumentPage = {
  load(ctx) {
    const { documentId, document } = requestedDocument(ctx)
    return document ? undefined : redirectForUnknownDocument(ctx, documentId)
  },

  get(ctx, model) {
    const { documentId, document } = requestedDocument(ctx)
    const words = ctx.page.content.text
    Object.assign(model, {
      summaryRows: [
        { key: words.reference, value: document.documentReference },
        { key: words.type, value: document.documentTypeLabel },
        { key: words.dateOfIssue, value: document.dateOfIssue },
        { key: words.file, value: document.fileName }
      ].map(({ key, value }) => ({
        key: { text: key },
        value: { text: value }
      })),
      deleteAction: addressOfPage(ctx.journey, 'delete-document', {
        [DOCUMENT_ID_QUERY_NAME]: documentId
      }),
      backLink: uploadDocumentsAddressOf(ctx)
    })
  },

  validate(ctx) {
    const { documentId, document } = requestedDocument(ctx)
    return { ok: true, value: { documentId, found: Boolean(document) } }
  },

  process(ctx, { documentId, found }) {
    if (!found) {
      return redirectForUnknownDocument(ctx, documentId)
    }
    removeDocumentAndLog(ctx, documentId)
    return { redirect: uploadDocumentsAddressOf(ctx) }
  }
}

module.exports = { deleteDocumentPage }
