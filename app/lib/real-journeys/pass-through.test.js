import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest'

const {
  startStandInRealFrontend,
  SET_COOKIES
} = require('../../../test-support/stand-in-real-frontend')
const {
  startKitLikeApp,
  browserAt
} = require('../../../test-support/kit-session-app')
const fs = require('fs')
const path = require('path')
const { makeTempDir } = require('../../../test-support/content-folder')
const { quietTestRun } = require('../../../test-support/quiet-test-run')
const { readLedger } = require('./ledger')
const {
  writeOverlayFolder,
  radiosMarkdown
} = require('../../../test-support/overlay-folder')

const closers = []
const tempDirs = []

const setUp = async () => {
  const frontend = await startStandInRealFrontend()
  closers.push(() => frontend.close())
  const overlay = {
    id: 'high-risk-plants',
    setBase: '/high-risk-plants',
    port: frontend.port
  }
  const app = await startKitLikeApp([overlay])
  closers.push(app.close)
  return { frontend, overlay, origin: app.origin }
}

const echoed = async (response) => {
  const echo = await response.json()
  return { ...echo, body: Buffer.from(echo.body, 'base64') }
}

const { silenceConsole, closeAndRemove, restoreMocks } = quietTestRun({
  vi,
  closers,
  tempDirs
})
beforeEach(silenceConsole)
afterEach(closeAndRemove)
afterEach(restoreMocks)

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

describe('#createPassThrough own pages', () => {
  it('answers a GET with no inventory warning when the inventory file is missing', async () => {
    const frontend = await startStandInRealFrontend()
    closers.push(() => frontend.close())
    const overlaysDir = writeOverlayFolder({
      set: 'high-risk-plants',
      entries: [
        {
          id: 'arrival-status',
          yaml: 'field: arrivalStatus',
          markdown: radiosMarkdown('Taken', 'arrivalStatus', ['a', 'b'])
        }
      ]
    })
    const overlay = {
      id: 'high-risk-plants',
      setBase: '/high-risk-plants',
      port: frontend.port,
      overlaysDir,
      inventoryFile: path.join(overlaysDir, 'missing-inventory.json')
    }
    const app = await startKitLikeApp([overlay])
    closers.push(app.close)

    const response = await browserAt(app.origin).get('/high-risk-plants/page')

    expect(response.status).toBe(200)
    expect(
      console.warn.mock.calls.filter(([message]) =>
        String(message).includes('inventory')
      )
    ).toEqual([])
  })
})

describe('#createPassThrough after an overlay moves', () => {
  it('serves an untouched page from the frontend the running entry names once its port and pin change', async () => {
    const first = await startStandInRealFrontend()
    const second = await startStandInRealFrontend()
    closers.push(
      () => first.close(),
      () => second.close()
    )
    const overlays = [
      {
        id: 'high-risk-plants',
        setBase: '/high-risk-plants',
        port: first.port,
        pin: 'a'.repeat(40)
      }
    ]
    const app = await startKitLikeApp(overlays)
    closers.push(app.close)
    const browser = browserAt(app.origin)

    const before = await (await browser.get('/high-risk-plants/which')).text()
    overlays.splice(0, 1, {
      ...overlays[0],
      port: second.port,
      pin: 'b'.repeat(40)
    })
    const after = await (await browser.get('/high-risk-plants/which')).text()

    expect(before).toBe(`answered by stand-in on port ${first.port}`)
    expect(after).toBe(`answered by stand-in on port ${second.port}`)
  })
})

describe('#createPassThrough ledger', () => {
  const NOTIFICATION = '/high-risk-plants/notifications/n1'

  const setUpRecording = async () => {
    const frontend = await startStandInRealFrontend()
    closers.push(() => frontend.close())
    const overlaysDir = makeTempDir('overlays')
    tempDirs.push(overlaysDir)
    fs.mkdirSync(path.join(overlaysDir, 'high-risk-plants'))
    const inventoryFile = path.join(overlaysDir, 'inventory.json')
    fs.writeFileSync(
      inventoryFile,
      JSON.stringify([
        { id: 'commodities', slug: 'commodities' },
        { id: 'commodity-details', slug: 'commodities/details' },
        { id: 'commodity-type', slug: 'commodity-type' },
        { id: 'arrival-status', slug: 'arrival-status' },
        { id: 'guarded', slug: 'guarded' }
      ])
    )
    const overlay = {
      id: 'high-risk-plants',
      frontend: 'plants',
      set: 'high-risk-plants',
      setBase: '/high-risk-plants',
      pin: 'a'.repeat(40),
      port: frontend.port,
      overlaysDir,
      inventoryFile
    }
    const app = await startKitLikeApp([overlay])
    closers.push(app.close)
    return { overlay, browser: browserAt(app.origin) }
  }

  it('records a refused answer and a guard redirect from an untouched page, and leaves the redirect of a normal branch out', async () => {
    const { overlay, browser } = await setUpRecording()

    await browser.get(`${NOTIFICATION}/guarded`)
    await browser.get(`${NOTIFICATION}/commodities`)
    await browser.post(
      `${NOTIFICATION}/arrival-status`,
      'action=continue',
      'application/x-www-form-urlencoded'
    )

    expect(
      readLedger(overlay).map(({ kind, page, detail }) => [kind, page, detail])
    ).toEqual([
      ['guard-redirect', 'guarded', 'commodity-type'],
      ['refused-answer', 'arrival-status', '']
    ])
  })
})

describe('#createPassThrough answers mirror', () => {
  const page = '/high-risk-plants/notifications/n1/arrival-details'
  const FORM = 'application/x-www-form-urlencoded'

  it('copies the answers of a proxied POST the real service accepted into the notification mirror and leaves the Kit session data as it was', async () => {
    const { origin } = await setUp()
    const browser = browserAt(origin)
    await browser.get('/kit/data?country=Spain')

    await browser.post(
      page,
      'arrivalStatus=already-arrived&crumb=token&action=continue',
      FORM
    )
    const afterwards = await (await browser.get('/kit/data')).json()

    expect(afterwards.data).toEqual({ country: 'Spain' })
    expect(afterwards.overlayAnswers['high-risk-plants'].n1.mirror).toEqual({
      arrivalStatus: 'already-arrived'
    })
  })

  it('copies nothing from a proxied POST the real service refused', async () => {
    const { origin } = await setUp()
    const browser = browserAt(origin)

    const refused = await browser.post(page, 'crumb=token&unrelated=x', FORM)
    const afterwards = await (await browser.get('/kit/data')).json()

    expect(refused.status).toBe(400)
    expect(afterwards.overlayAnswers).toBeUndefined()
  })
})
