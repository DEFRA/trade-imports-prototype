import { afterEach, describe, expect, it, vi } from 'vitest'
import {
  expectOneLog,
  journeyContext
} from '../../../test-support/converted-journey-context'

const { deleteDocumentPage } = require('./delete-document')
const { uploadDocumentsPageOf } = require('./upload-documents')

const { contextForPage } = journeyContext('sign-in-to-dashboard')

const sessionWithDocument = () => ({
  notificationReference: 'GBN-AG-26-ABC123',
  uploadedDocuments: [
    {
      id: 'doc-1',
      documentReference: 'DOC-1',
      documentType: 'itahc',
      documentTypeLabel: 'ITAHC label',
      dateOfIssue: '27/3/2026',
      fileName: 'certificate.pdf',
      virusStatus: 'passed'
    }
  ]
})

const contextFor = (documentId) =>
  contextForPage('delete-document', {
    data: sessionWithDocument(),
    query: { documentId }
  })

afterEach(() => {
  vi.restoreAllMocks()
})

describe('removing a document with confirmation', () => {
  it('links each document on the upload page to its confirmation', () => {
    const ctx = contextForPage('upload-documents', {
      data: sessionWithDocument()
    })
    const model = {}

    uploadDocumentsPageOf({ confirmsRemoval: true }).get(ctx, model)

    expect(model.documents[0].removeHref).toBe(
      '/sign-in-to-dashboard/delete-document?documentId=doc-1'
    )
  })

  it('gives no confirmation address when removal is not confirmed', () => {
    const ctx = contextForPage('upload-documents', {
      data: sessionWithDocument()
    })
    const model = {}

    uploadDocumentsPageOf({ confirmsRemoval: false }).get(ctx, model)

    expect(model.documents[0].removeHref).toBeUndefined()
  })

  it('removes a document straight from the upload page and logs once', () => {
    const info = vi.spyOn(console, 'info').mockImplementation(() => {})
    const ctx = contextForPage('upload-documents', {
      data: sessionWithDocument(),
      body: { action: 'remove:doc-1' }
    })
    const uploadDocumentsPage = uploadDocumentsPageOf({
      confirmsRemoval: false
    })

    const outcome = uploadDocumentsPage.validate(ctx)
    const result = uploadDocumentsPage.process(ctx, outcome.value)

    expect(ctx.data.uploadedDocuments).toEqual([])
    expect(result).toEqual({ redirect: ctx.page.path })
    expectOneLog(
      info,
      'Document removed from the notification',
      { documentId: 'doc-1', reference: 'GBN-AG-26-ABC123' },
      ctx
    )
  })

  it('shows the document to be removed', () => {
    const ctx = contextFor('doc-1')
    const model = {}

    deleteDocumentPage.get(ctx, model)

    expect(model.summaryRows.map(({ value }) => value.text)).toEqual([
      'DOC-1',
      'ITAHC label',
      '27/3/2026',
      'certificate.pdf'
    ])
  })

  it('removes the document, logs once and returns to the upload page', () => {
    const info = vi.spyOn(console, 'info').mockImplementation(() => {})
    const ctx = contextFor('doc-1')

    const outcome = deleteDocumentPage.validate(ctx)
    const result = deleteDocumentPage.process(ctx, outcome.value)

    expect(ctx.data.uploadedDocuments).toEqual([])
    expect(result).toEqual({
      redirect: '/sign-in-to-dashboard/upload-documents'
    })
    expectOneLog(
      info,
      'Document removed from the notification',
      { documentId: 'doc-1', reference: 'GBN-AG-26-ABC123' },
      ctx
    )
  })

  it('redirects an unknown document to the upload page and warns once', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
    const ctx = contextFor('no-such-document')

    const result = deleteDocumentPage.load(ctx)

    expect(result).toEqual({
      redirect: '/sign-in-to-dashboard/upload-documents'
    })
    expectOneLog(
      warn,
      'Document not found, redirected to upload documents',
      { documentId: 'no-such-document' },
      ctx
    )
    expect(ctx.data.uploadedDocuments).toHaveLength(1)
  })
})
