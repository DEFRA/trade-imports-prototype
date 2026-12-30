const { BASE_PATH, JOURNEY_ID } = require('./journey')

const ONE_YEAR_MS = 365 * 24 * 60 * 60 * 1000

const sessionCookieOptions = { path: BASE_PATH, sameSite: 'lax' }
const lastingCookieOptions = { ...sessionCookieOptions, maxAge: ONE_YEAR_MS }

function readCookie(req, name) {
  const cookies = String(req.headers?.cookie ?? '').split(';')
  const entry = cookies
    .map((cookie) => cookie.trim())
    .find((cookie) => cookie.startsWith(`${name}=`))
  if (!entry) {
    return ''
  }
  try {
    return decodeURIComponent(entry.slice(name.length + 1))
  } catch (err) {
    console.warn('Cookie value ignored, it is not valid encoding', {
      journeyId: JOURNEY_ID,
      cookie: name,
      err
    })
    return ''
  }
}

module.exports = {
  sessionCookieOptions,
  lastingCookieOptions,
  readCookie
}
