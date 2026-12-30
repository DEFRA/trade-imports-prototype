const { errorListOf, refusal } = require('./page-errors')
const { trimmed } = require('./posted-values')
const { overviewAddressOf, returnToOverview } = require('./save-and-return')
const { addressOfPage } = require('./journey-pages')
const { DOCUMENT_ID_QUERY_NAME } = require('./page-subject')
const {
  addDocument,
  documentErrors,
  documentsWithStatus,
  documentTypeOptionsOf,
  isAnythingEntered,
  markVirusCheckPassed,
  postedDocumentOf,
  removeDocumentAndLog,
  withDocumentLimit
} = require('./uploaded-documents')

const virusCheckAddressOf = (journey) =>
  `${journey.basePath}/upload-documents/virus-check`

const documentTypeItems = (words, selected) => [
  { value: '', text: words.documentTypes.selectOne, selected: !selected },
  ...documentTypeOptionsOf(words).map(({ value, text }) => ({
    value,
    text,
    selected: selected === value
  }))
]

function validateDocument(ctx, { requireDocument }) {
  const words = ctx.page.content.text
  const values = postedDocumentOf(ctx, documentTypeOptionsOf(words))
  if (!requireDocument && !isAnythingEntered(ctx.body)) {
    return { ok: true, value: { values: null } }
  }
  const errors = documentErrors(ctx.data, values, words)
  return Object.keys(errors).length === 0
    ? { ok: true, value: { values } }
    : refusal({ errors, values })
}

function validateOrRemoveDocument(ctx) {
  const removeActionPrefix = 'remove:'
  const action = trimmed(ctx.body.action)
  if (action.startsWith(removeActionPrefix)) {
    return {
      ok: true,
      value: { documentId: action.slice(removeActionPrefix.length) }
    }
  }
  return validateDocument(ctx, { requireDocument: action === 'add-another' })
}

function saveOrRemoveDocument(ctx, { values, documentId }) {
  if (documentId !== undefined && !removeDocumentAndLog(ctx, documentId)) {
    console.warn('Unknown document removal ignored, nothing removed', {
      journeyId: ctx.journey.id,
      pageId: ctx.page.id,
      documentId
    })
  }
  if (values) {
    addDocument(ctx.data, values, documentTypeOptionsOf(ctx.page.content.text))
  }
  const staysOnPage =
    documentId !== undefined || trimmed(ctx.body.action) === 'add-another'
  return staysOnPage ? { redirect: ctx.page.path } : returnToOverview(ctx)
}

const withRemoveHref = (ctx, documents) =>
  documents.map((document) => ({
    ...document,
    removeHref: addressOfPage(ctx.journey, 'delete-document', {
      [DOCUMENT_ID_QUERY_NAME]: document.id
    })
  }))

/**
 * The upload documents page's hooks.
 * @param {object} options
 * @param {boolean} options.confirmsRemoval Whether removing a document opens the delete document page first.
 */
function uploadDocumentsPageOf({ confirmsRemoval }) {
  return {
    getOnError: true,

    get(ctx, model) {
      const words = ctx.page.content.text
      const blankDocument = {
        documentReference: '',
        documentType: '',
        dateOfIssue: '',
        attachmentFileName: ''
      }
      const values = model.values ?? blankDocument
      const documents = documentsWithStatus(ctx.data, words.status)
      Object.assign(model, {
        values,
        errors: model.errors ?? {},
        errorList: errorListOf(model.errors),
        overviewAddress: overviewAddressOf(ctx),
        documentTypeItems: documentTypeItems(words, values.documentType),
        documents: confirmsRemoval ? withRemoveHref(ctx, documents) : documents,
        attachmentRequirements:
          words.attachment.requirements.map(withDocumentLimit),
        virusCheckAddress: virusCheckAddressOf(ctx.journey)
      })
    },

    validate: validateOrRemoveDocument,

    process: saveOrRemoveDocument,

    routes(router, journey) {
      router.post(`${virusCheckAddressOf(journey)}/:documentId`, (req, res) => {
        const document = markVirusCheckPassed(
          req.session.data,
          req.params.documentId
        )
        if (!document) {
          console.warn('Virus check for an unknown document, no status given', {
            journeyId: journey.id,
            documentId: req.params.documentId
          })
        }
        res.json({ virusStatus: document?.virusStatus ?? null })
      })
      return {}
    }
  }
}

module.exports = { uploadDocumentsPageOf }
