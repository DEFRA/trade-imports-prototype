const PREVIEW_MARKER = 'inPreview'
const PREVIEW_MARKER_VALUE = 'true'

const PREVIEW_ANSWERS_KEY = 'previewAnswers'
const VISITOR_ANSWERS_KEY = 'visitorAnswers'

function clone(value) {
  return JSON.parse(JSON.stringify(value))
}

function carriesPreviewMarker(req) {
  const query = req.query || {}
  const body = req.body || {}
  return (
    query[PREVIEW_MARKER] === PREVIEW_MARKER_VALUE ||
    body[PREVIEW_MARKER] === PREVIEW_MARKER_VALUE
  )
}

function previewMarker() {
  return { name: PREVIEW_MARKER, value: PREVIEW_MARKER_VALUE }
}

function previewMarkerParam() {
  return `${PREVIEW_MARKER}=${PREVIEW_MARKER_VALUE}`
}

function withPreviewMarker(url) {
  return `${url}${url.includes('?') ? '&' : '?'}${previewMarkerParam()}`
}

function restoreVisitorAnswers(req) {
  const visitorAnswers = req.session[VISITOR_ANSWERS_KEY] || {}
  const writtenKeys = Object.keys({ ...req.query, ...req.body }).filter(
    (key) => !key.startsWith('_')
  )
  for (const key of writtenKeys) {
    if (Object.hasOwn(visitorAnswers, key)) {
      req.session.data[key] = clone(visitorAnswers[key])
    } else {
      delete req.session.data[key]
    }
  }
}

function isolateVisitorAnswers(req, { opensPreviewedSummary, sample }) {
  if (!opensPreviewedSummary && !carriesPreviewMarker(req)) {
    req.session[VISITOR_ANSWERS_KEY] = clone(req.session.data)
    return
  }
  restoreVisitorAnswers(req)
  if (opensPreviewedSummary || !req.session[PREVIEW_ANSWERS_KEY]) {
    req.session[PREVIEW_ANSWERS_KEY] = clone(sample)
  }
}

function answersForRequest(req, { opensPreviewedSummary }) {
  const inPreview = opensPreviewedSummary || carriesPreviewMarker(req)
  return {
    inPreview,
    data: inPreview ? req.session[PREVIEW_ANSWERS_KEY] : req.session.data
  }
}

module.exports = {
  PREVIEW_MARKER,
  answersForRequest,
  isolateVisitorAnswers,
  previewMarker,
  previewMarkerParam,
  withPreviewMarker
}
