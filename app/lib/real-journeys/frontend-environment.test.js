import { describe, it, expect } from 'vitest'
const { frontendEnvironment } = require('./frontend-environment')

describe('#frontendEnvironment', () => {
  it('holds the stub mode, cached templates, loopback host and port', () => {
    expect(
      frontendEnvironment({ overlay: { id: 'high-risk-plants' }, port: 4123 })
    ).toEqual({
      NODE_ENV: 'development',
      STUB_MODE: 'true',
      NUNJUCKS_WATCH: 'false',
      NUNJUCKS_NO_CACHE: 'false',
      HOST: '127.0.0.1',
      PORT: '4123',
      AUTH_SESSION_COOKIE_NAME: 'session-high-risk-plants'
    })
  })

  it('gives two overlays of one frontend different session cookie names', () => {
    const live = frontendEnvironment({
      overlay: { id: 'live-animals' },
      port: 1
    })
    const germinal = frontendEnvironment({
      overlay: { id: 'germinal-products' },
      port: 2
    })

    expect(live.AUTH_SESSION_COOKIE_NAME).not.toBe(
      germinal.AUTH_SESSION_COOKIE_NAME
    )
  })
})
