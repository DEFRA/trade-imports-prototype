import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest'
import { createPassThrough } from './pass-through'

const {
  express,
  expressSession,
  autoStoreData
} = require('../../../test-support/kit-dependencies')
const {
  startStandInRealFrontend,
  SET_COOKIES
} = require('../../../test-support/stand-in-real-frontend')

const closers = []

const startKitLikeApp = async (overlays) => {
  const app = express()
  app.use(
    expressSession({ secret: 'test', resave: false, saveUninitialized: true })
  )
  app.use(express.json())
  app.use(express.urlencoded({ extended: true }))
  app.use(autoStoreData)
  app.get('/kit/data', (req, res) =>
    res.json({
      data: req.session.data,
      currentOverlayId: req.session.currentOverlayId
    })
  )
  app.use(createPassThrough(() => overlays))
  const server = await new Promise((resolve) => {
    const listening = app.listen(0, '127.0.0.1', () => resolve(listening))
  })
  closers.push(() => new Promise((done) => server.close(done)))
  return `http://127.0.0.1:${server.address().port}`
}

const browserAt = (origin) => {
  let cookie = ''
  const call = async (path, init = {}) => {
    const response = await fetch(`${origin}${path}`, {
      redirect: 'manual',
      ...init,
      headers: { ...init.headers, cookie }
    })
    const sessionCookie = response.headers
      .getSetCookie()
      .find((entry) => entry.startsWith('connect.sid'))
    if (sessionCookie) {
      cookie = sessionCookie.split(';')[0]
    }
    return response
  }
  return {
    get: call,
    post: (path, body, contentType) =>
      call(path, {
        method: 'POST',
        body,
        headers: { 'content-type': contentType }
      })
  }
}

const setUp = async () => {
  const frontend = await startStandInRealFrontend()
  closers.push(() => frontend.close())
  const overlay = {
    id: 'high-risk-plants',
    setBase: '/high-risk-plants',
    port: frontend.port
  }
  return { frontend, overlay, origin: await startKitLikeApp([overlay]) }
}

const echoed = async (response) => {
  const echo = await response.json()
  return { ...echo, body: Buffer.from(echo.body, 'base64') }
}

beforeEach(() => {
  vi.spyOn(console, 'log').mockImplementation(() => {})
  vi.spyOn(console, 'warn').mockImplementation(() => {})
})

afterEach(async () => {
  await Promise.all(closers.splice(0).map((close) => close()))
  vi.restoreAllMocks()
})

describe('#createPassThrough bodies', () => {
  it('re-serialises a urlencoded body with a repeated field and the crumb', async () => {
    const { origin } = await setUp()

    const response = await browserAt(origin).post(
      '/high-risk-plants/echo',
      'species=a&species=b&crumb=token',
      'application/x-www-form-urlencoded'
    )

    expect((await echoed(response)).body.toString()).toBe(
      'species=a&species=b&crumb=token'
    )
  })

  it('re-serialises a JSON body', async () => {
    const { origin } = await setUp()

    const response = await browserAt(origin).post(
      '/high-risk-plants/echo',
      JSON.stringify({ answer: 'yes' }),
      'application/json'
    )

    expect(JSON.parse((await echoed(response)).body.toString())).toEqual({
      answer: 'yes'
    })
  })

  it('streams a multipart upload byte for byte', async () => {
    const { origin } = await setUp()
    const bytes = Buffer.from([0, 255, 1, 254, 13, 10, 45, 45, 7])
    const multipart = Buffer.concat([
      Buffer.from(
        '--edge\r\nContent-Disposition: form-data; name="file"; filename="a.bin"\r\nContent-Type: application/octet-stream\r\n\r\n'
      ),
      bytes,
      Buffer.from('\r\n--edge--\r\n')
    ])

    const response = await browserAt(origin).post(
      '/high-risk-plants/echo',
      multipart,
      'multipart/form-data; boundary=edge'
    )

    expect((await echoed(response)).body.equals(multipart)).toBe(true)
  })
})

describe('#createPassThrough responses', () => {
  it('relays every Set-Cookie of the real response', async () => {
    const { origin } = await setUp()

    const response = await browserAt(origin).get('/high-risk-plants/cookies')

    expect(response.headers.getSetCookie()).toEqual(
      expect.arrayContaining(SET_COOKIES)
    )
  })

  it('relays gzip content unchanged', async () => {
    const { origin } = await setUp()

    const response = await browserAt(origin).get('/high-risk-plants/gzip')

    expect(response.headers.get('content-encoding')).toBe('gzip')
    expect(await response.text()).toBe('compressed answer')
  })

  it('sends stub sign-in on to the set base and sign-out to the home page', async () => {
    const { origin } = await setUp()

    const signIn = await browserAt(origin).get('/auth/stub-sign-in')
    const signOut = await browserAt(origin).get('/auth/sign-out')

    expect(signIn.headers.get('location')).toBe('/high-risk-plants')
    expect(signOut.headers.get('location')).toBe('/')
  })

  it('answers 502 naming the overlay when its frontend refuses the connection', async () => {
    const { frontend, origin } = await setUp()
    await frontend.close()

    const response = await browserAt(origin).get('/high-risk-plants/page')

    expect(response.status).toBe(502)
    expect(await response.text()).toContain('high-risk-plants')
  })
})

describe('#createPassThrough Kit session data', () => {
  it('keeps proxied answers out of the Kit session and records the current overlay', async () => {
    const { origin } = await setUp()
    const browser = browserAt(origin)
    await browser.get('/kit/data?country=Spain')

    const proxied = await browser.post(
      '/high-risk-plants/echo',
      'country=France&crumb=token&from=trail',
      'application/x-www-form-urlencoded'
    )
    const afterwards = await (await browser.get('/kit/data')).json()

    expect((await echoed(proxied)).body.toString()).toBe(
      'country=France&crumb=token&from=trail'
    )
    expect(afterwards).toEqual({
      data: { country: 'Spain' },
      currentOverlayId: 'high-risk-plants'
    })
  })

  it('leaves session data empty when the first request is a proxied one with no stored session', async () => {
    const { origin } = await setUp()
    const browser = browserAt(origin)

    await browser.post(
      '/high-risk-plants/echo',
      'country=France',
      'application/x-www-form-urlencoded'
    )
    const afterwards = await (await browser.get('/kit/data')).json()

    expect(afterwards).toEqual({
      data: {},
      currentOverlayId: 'high-risk-plants'
    })
  })
})
