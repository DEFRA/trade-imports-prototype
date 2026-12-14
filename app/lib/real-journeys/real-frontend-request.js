const FORM_ENCODING = 'application/x-www-form-urlencoded'

const requestReal = async ({ overlay, path, method, cookieHeader, body }) => {
  const response = await fetch(`http://127.0.0.1:${overlay.port}${path}`, {
    method,
    redirect: 'manual',
    headers: {
      ...(cookieHeader ? { cookie: cookieHeader } : {}),
      ...(body ? { 'content-type': FORM_ENCODING } : {})
    },
    body
  })
  return {
    status: response.status,
    location: response.headers.get('location'),
    setCookies: response.headers.getSetCookie(),
    text: await response.text()
  }
}

/**
 * A GET of a path on a running real frontend, redirects not followed.
 * Answers `{ status, location, setCookies, text }`.
 */
const fetchReal = (overlay, path, cookieHeader) =>
  requestReal({ overlay, path, method: 'GET', cookieHeader })

/** A form POST to a path on a running real frontend, answered as `fetchReal` answers. */
const postReal = (overlay, path, cookieHeader, body) =>
  requestReal({ overlay, path, method: 'POST', cookieHeader, body })

module.exports = { fetchReal, postReal }
