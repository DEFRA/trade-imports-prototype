const FORM_ENCODING = 'application/x-www-form-urlencoded'
const VIEW_MODEL_HEADER = 'x-prototype-view-model'

const requestReal = async ({
  overlay,
  path,
  method,
  cookieHeader,
  body,
  headers = {}
}) => {
  const response = await fetch(`http://127.0.0.1:${overlay.port}${path}`, {
    method,
    redirect: 'manual',
    headers: {
      ...(cookieHeader ? { cookie: cookieHeader } : {}),
      ...(body ? { 'content-type': FORM_ENCODING } : {}),
      ...headers
    },
    body
  })
  return {
    status: response.status,
    location: response.headers.get('location'),
    contentType: response.headers.get('content-type') ?? '',
    setCookies: response.headers.getSetCookie(),
    text: await response.text()
  }
}

/**
 * A GET of a path on a running real frontend, redirects not followed.
 * Answers `{ status, location, contentType, setCookies, text }`.
 */
const fetchReal = (overlay, path, cookieHeader) =>
  requestReal({ overlay, path, method: 'GET', cookieHeader })

/** A form POST to a path on a running real frontend, answered as `fetchReal` answers. */
const postReal = (overlay, path, cookieHeader, body) =>
  requestReal({ overlay, path, method: 'POST', cookieHeader, body })

/**
 * The view context a running real frontend gives for a path when asked for
 * it in stub mode: the parsed JSON of a 200 answer, and undefined for any
 * other answer, such as the page itself from a frontend without the read.
 */
const fetchViewModel = async (overlay, path, cookieHeader) => {
  const real = await requestReal({
    overlay,
    path,
    method: 'GET',
    cookieHeader,
    headers: { [VIEW_MODEL_HEADER]: '1' }
  })
  return real.status === 200 && real.contentType.includes('application/json')
    ? JSON.parse(real.text)
    : undefined
}

const isRedirectStatus = (status) => status >= 300 && status < 400

module.exports = { fetchReal, postReal, fetchViewModel, isRedirectStatus }
