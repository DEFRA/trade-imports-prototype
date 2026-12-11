import { describe, expect, it } from 'vitest'
import {
  PREVIEW_MARKER,
  answersForRequest,
  isolateVisitorAnswers,
  previewMarkerParam,
  withPreviewMarker
} from './preview-store'

const SAMPLE = { trick: 'sample-trick' }

function requestWith({ query = {}, body = {}, data = {}, session = {} } = {}) {
  return { query, body, session: { ...session, data } }
}

function answersFor(req, { opensPreviewedSummary, sample = SAMPLE }) {
  isolateVisitorAnswers(req, { opensPreviewedSummary, sample })
  return answersForRequest(req, { opensPreviewedSummary })
}

describe('preview store', () => {
  describe('opening a previewed summary page', () => {
    it('seeds the preview store with the sample answers', () => {
      const req = requestWith({ data: { trick: 'mine' } })

      const answers = answersFor(req, { opensPreviewedSummary: true })

      expect(answers).toEqual({ inPreview: true, data: SAMPLE })
    })

    it('leaves the visitor answers as they were', () => {
      const visitorRequest = requestWith({ data: { trick: 'mine' } })
      answersFor(visitorRequest, { opensPreviewedSummary: false })
      const previewRequest = requestWith({
        data: { trick: 'mine' },
        session: visitorRequest.session
      })

      answersFor(previewRequest, { opensPreviewedSummary: true })

      expect(previewRequest.session.data).toEqual({ trick: 'mine' })
    })

    it('keeps a __proto__ key in the sample answers off Object.prototype', () => {
      const hostileSample = JSON.parse('{"__proto__":{"polluted":"yes"}}')
      const req = requestWith({ data: { trick: 'mine' } })

      answersFor(req, { opensPreviewedSummary: true, sample: hostileSample })

      expect({}.polluted).toBeUndefined()
    })
  })

  describe('a request that carries the preview marker', () => {
    function openPreview(visitorData) {
      const session = {}
      const visit = requestWith({ data: visitorData, session })
      answersFor(visit, { opensPreviewedSummary: false })
      const open = requestWith({ data: visitorData, session: visit.session })
      answersFor(open, { opensPreviewedSummary: true })
      return open.session
    }

    it('reads the preview store', () => {
      const session = openPreview({ trick: 'mine' })
      const req = requestWith({
        query: { [PREVIEW_MARKER]: 'true' },
        data: { trick: 'mine' },
        session
      })

      const answers = answersFor(req, { opensPreviewedSummary: false })

      expect(answers).toEqual({ inPreview: true, data: SAMPLE })
    })

    it('puts back the visitor value the kit stored from the request body', () => {
      const session = openPreview({ trick: 'mine' })
      const req = requestWith({
        body: { [PREVIEW_MARKER]: 'true', trick: 'submitted' },
        data: { trick: 'submitted' },
        session
      })

      answersFor(req, { opensPreviewedSummary: false })

      expect(req.session.data).toEqual({ trick: 'mine' })
    })

    it('removes a key the visitor never had', () => {
      const session = openPreview({})
      const req = requestWith({
        body: { [PREVIEW_MARKER]: 'true', extra: 'submitted' },
        data: { extra: 'submitted' },
        session
      })

      answersFor(req, { opensPreviewedSummary: false })

      expect(req.session.data).toEqual({})
    })
  })

  describe('a request without the marker', () => {
    it('reads the visitor answers', () => {
      const req = requestWith({ data: { trick: 'mine' } })

      const answers = answersFor(req, { opensPreviewedSummary: false })

      expect(answers).toEqual({ inPreview: false, data: { trick: 'mine' } })
    })

    it('keeps the visitor data when isolating', () => {
      const req = requestWith({ data: { trick: 'mine' } })

      isolateVisitorAnswers(req, {
        opensPreviewedSummary: false,
        sample: SAMPLE
      })

      expect(req.session.data).toEqual({ trick: 'mine' })
    })
  })

  describe('answersForRequest', () => {
    it('does not modify the session', () => {
      const req = requestWith({
        query: { [PREVIEW_MARKER]: 'true' },
        data: { trick: 'mine' },
        session: { previewAnswers: { trick: 'sample-trick' } }
      })
      const before = structuredClone(req.session)

      answersForRequest(req, { opensPreviewedSummary: false })

      expect(req.session).toEqual(before)
    })
  })

  it('adds the marker to a url', () => {
    expect(withPreviewMarker('/a/b?change=true')).toBe(
      `/a/b?change=true&${previewMarkerParam()}`
    )
    expect(withPreviewMarker('/a/b')).toBe(`/a/b?${previewMarkerParam()}`)
  })

  it('names the marker as one query pair', () => {
    expect(previewMarkerParam()).toBe(`${PREVIEW_MARKER}=true`)
  })
})
