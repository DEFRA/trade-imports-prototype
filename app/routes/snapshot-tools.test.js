import fs from 'fs'
import path from 'path'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { load } from 'cheerio'

const { express } = require('../../test-support/kit-dependencies')
const { viewEngine } = require('../../test-support/view-engine')
const { trackTempDirs } = require('../../test-support/content-folder')
const { cleanUp } = require('../../test-support/clean-up')
const { createSnapshotToolsRouter } = require('./snapshot-tools')
const { snapshotPictureUrl } = require('../lib/journey-engine/snapshot-record')

const { tempDir, removeAll } = trackTempDirs()
const servers = []

const startApp = async (options) => {
  const environment = viewEngine({
    layoutDir: tempDir('layout'),
    govukMacros: {
      govukNotificationBanner: 'notification-banner',
      govukErrorSummary: 'error-summary',
      govukInput: 'input',
      govukButton: 'button'
    }
  })
  const app = express()
  app.use((req, res, next) => {
    res.render = (view, context) =>
      res.type('html').send(environment.render(`${view}.html`, context))
    next()
  })
  app.use(createSnapshotToolsRouter(options))
  const server = await new Promise((resolve) => {
    const listening = app.listen(0, '127.0.0.1', () => resolve(listening))
  })
  servers.push(server)
  return `http://127.0.0.1:${server.address().port}`
}

const post = (origin, fields) =>
  fetch(`${origin}/tools/snapshot`, {
    method: 'POST',
    headers: { 'content-type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams(fields)
  })

afterEach(() => cleanUp({ removeAll, servers }))

describe('the snapshot tools page', () => {
  it('offers a form for each real journey', async () => {
    const origin = await startApp({
      isOffered: () => true,
      journeyIds: ['plants', 'animals']
    })

    const body = await (await fetch(`${origin}/tools/snapshot`)).text()

    expect(body).toContain('Take a snapshot of plants')
    expect(body).toContain('Take a snapshot of animals')
  })

  it('asks for a commit hash and says an empty one takes the latest on the journey branch', async () => {
    const origin = await startApp({ journeyIds: ['plants'] })

    const body = await (await fetch(`${origin}/tools/snapshot`)).text()

    expect(load(body)('#commit-plants-hint').text().trim()).toBe(
      "A commit hash. Leave empty to take the latest on the journey's branch."
    )
  })

  describe('where the tools are offered', () => {
    const originalNodeEnv = process.env.NODE_ENV

    afterEach(() => {
      process.env.NODE_ENV = originalNodeEnv
    })

    it('is not there in production', async () => {
      process.env.NODE_ENV = 'production'
      const origin = await startApp({ journeyIds: ['plants'] })

      const shown = await fetch(`${origin}/tools/snapshot`)
      const taken = await post(origin, { journey: 'plants' })

      expect(shown.status).toBe(404)
      expect(taken.status).toBe(404)
    })

    it('is there in development', async () => {
      process.env.NODE_ENV = 'development'
      const origin = await startApp({ journeyIds: ['plants'] })

      const shown = await fetch(`${origin}/tools/snapshot`)

      expect(shown.status).toBe(200)
      expect(await shown.text()).toContain('Take a snapshot of plants')
    })
  })

  it('asks for the snapshot with the journey and the commit and says how many pages it wrote', async () => {
    const asked = []
    const origin = await startApp({
      isOffered: () => true,
      journeyIds: ['plants'],
      takeSnapshot: async (request) => {
        asked.push(request)
        return {
          ok: true,
          result: { journey: 'plants', commit: 'abc1234', pages: [{}, {}] }
        }
      }
    })

    const response = await post(origin, {
      journey: 'plants',
      commit: ' abc1234 '
    })

    expect(asked).toEqual([{ journey: 'plants', commit: 'abc1234' }])
    expect(await response.text()).toContain('2 pages written')
  })

  it('shows what tim said when the snapshot is refused', async () => {
    const origin = await startApp({
      isOffered: () => true,
      journeyIds: ['plants'],
      takeSnapshot: async () => ({
        ok: false,
        message: 'plants already exists.'
      })
    })

    const response = await post(origin, { journey: 'plants', commit: '' })

    expect(await response.text()).toContain('plants already exists.')
  })

  it('refuses a journey that is not a real one without asking tim', async () => {
    const asked = []
    const origin = await startApp({
      isOffered: () => true,
      journeyIds: ['plants'],
      takeSnapshot: async (request) => asked.push(request)
    })

    const response = await post(origin, { journey: 'juggling', commit: '' })

    expect(response.status).toBe(400)
    expect(asked).toEqual([])
  })
})

describe('the pictures of a snapshot journey', () => {
  const PICTURE_BYTES = Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0x01])

  const startAppHoldingPicture = () => {
    const snapshotsDir = tempDir('snapshots')
    fs.mkdirSync(path.join(snapshotsDir, 'plants', 'pictures'), {
      recursive: true
    })
    fs.writeFileSync(
      path.join(snapshotsDir, 'plants', 'pictures', 'origin-1.jpeg'),
      PICTURE_BYTES
    )
    fs.writeFileSync(path.join(snapshotsDir, 'plants', 'snapshot.json'), '{}')
    return startApp({ isOffered: () => false, snapshotsDir })
  }

  it('serves a recorded picture at the address the card shows, where the snapshot tools are not offered', async () => {
    const origin = await startAppHoldingPicture()

    const response = await fetch(
      `${origin}${snapshotPictureUrl({ journeyId: 'plants', fileName: 'origin-1.jpeg' })}`
    )

    expect(response.status).toBe(200)
    expect(response.headers.get('content-type')).toBe('image/jpeg')
    expect(Buffer.from(await response.arrayBuffer())).toEqual(PICTURE_BYTES)
  })

  it('answers 404 for a name that leaves the pictures folder and for a picture that is not there', async () => {
    const origin = await startAppHoldingPicture()

    const statuses = await Promise.all(
      [
        '/snapshot-pictures/plants/..%2Fsnapshot.json',
        '/snapshot-pictures/plants/origin-2.jpeg'
      ].map(async (url) => (await fetch(`${origin}${url}`)).status)
    )

    expect(statuses).toEqual([404, 404])
  })

  it('logs one line naming the journey and file for a picture it refuses, and answers 404', async () => {
    const origin = await startAppHoldingPicture()
    const warned = []
    const warn = vi
      .spyOn(console, 'warn')
      .mockImplementation((message) => warned.push(message))

    try {
      const refused = await fetch(
        `${origin}/snapshot-pictures/plants/..%2Fsnapshot.json`
      )
      const missing = await fetch(
        `${origin}/snapshot-pictures/plants/origin-2.jpeg`
      )

      expect([refused.status, missing.status]).toEqual([404, 404])
    } finally {
      warn.mockRestore()
    }
    expect(warned).toEqual([
      'Refused snapshot picture: journey plants, file ../snapshot.json, not a plain name or not there',
      'Refused snapshot picture: journey plants, file origin-2.jpeg, not a plain name or not there'
    ])
  })
})
