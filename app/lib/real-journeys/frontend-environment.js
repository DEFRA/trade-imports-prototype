const sessionCookieNameOf = (overlay) => `session-${overlay.id}`

const frontendEnvironment = ({ overlay, port }) => ({
  NODE_ENV: 'development',
  STUB_MODE: 'true',
  NUNJUCKS_WATCH: 'false',
  NUNJUCKS_NO_CACHE: 'false',
  HOST: '127.0.0.1',
  PORT: String(port),
  AUTH_SESSION_COOKIE_NAME: sessionCookieNameOf(overlay)
})

module.exports = { frontendEnvironment, sessionCookieNameOf }
