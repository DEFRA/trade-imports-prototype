import fs from 'node:fs'
import http from 'node:http'
import path from 'node:path'
import { describe, it, expect, afterEach, beforeEach, vi } from 'vitest'
import { seedExamples, seederFileOf } from './seeding'

const { trackTempDirs } = require('../../../test-support/content-folder')
const { cleanUp } = require('../../../test-support/clean-up')

const SESSION_COOKIE = 'session-a-set'
const { tempDir, removeAll } = trackTempDirs()
const servers = []

const standInFrontend = async ({ refuseSteps = false } = {}) => {
  const server = http.createServer((req, res) => {
    if (req.url === '/auth/stub-sign-in') {
      res.writeHead(302, {
        location: '/',
        'set-cookie': [`${SESSION_COOKIE}=signed-in; Path=/; HttpOnly`]
      })
      res.end()
    } else if (req.url === '/create') {
      res.writeHead(200, {
        'set-cookie': ['known-journeys=one; Path=/']
      })
      res.end()
    } else if (req.url === '/step') {
      res.statusCode = refuseSteps ? 400 : 200
      res.end()
    } else {
      res.end()
    }
  })
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve))
  servers.push(server)
  return server.address().port
}

const writeSeedModules = (dir) => {
  fs.writeFileSync(
    path.join(dir, 'journey-client.js'),
    `export const createJourneyClient = (baseUrl, cookies) => ({
      cookies,
      get: (route) =>
        fetch(new URL(route, baseUrl), {
          headers: { cookie: cookies.map(({ name, value }) => name + '=' + value).join('; ') }
        })
    })`
  )
  fs.writeFileSync(
    path.join(dir, 'seed-notification.js'),
    `export const SEED_SHAPES = { draft: { steps: ['one'] } }
    export const createNotification = async (client) => {
      await client.get('/create')
      return 'j-1'
    }
    export const fillNotification = async (client) => {
      const response = await client.get('/step')
      if (response.status !== 200) {
        throw new Error('step one was rejected (' + response.status + ')')
      }
    }
    export const submitNotification = async () => {}`
  )
}

const overlayOn = (port, dir) => {
  const lighthouseDir = path.join(dir, 'scripts', 'lighthouse')
  fs.mkdirSync(lighthouseDir, { recursive: true })
  writeSeedModules(lighthouseDir)
  fs.writeFileSync(path.join(dir, 'package.json'), '{"type":"module"}')
  return {
    id: 'a-set',
    set: 'a-set',
    port,
    checkoutDir: dir,
    nodeBin: process.execPath
  }
}

beforeEach(() => {
  vi.spyOn(console, 'log').mockImplementation(() => {})
  vi.spyOn(console, 'warn').mockImplementation(() => {})
})

afterEach(async () => {
  await cleanUp({ removeAll, servers })
  vi.restoreAllMocks()
})

const checkout = () => tempDir('seed-checkout')

describe('#seedExamples', () => {
  it('signs in when the participant has no session and reports the session and known-journeys cookies', async () => {
    const overlay = overlayOn(await standInFrontend(), checkout())

    const outcome = await seedExamples({ overlay, cookieHeader: '' })

    expect(outcome.seeded).toEqual([
      { name: 'draft', journeyId: 'j-1', submitted: false }
    ])
    expect(outcome.setCookies).toEqual([
      `${SESSION_COOKIE}=signed-in; Path=/; HttpOnly`,
      'known-journeys=one; Path=/'
    ])
  })

  it('keeps the participant session and reports only the cookies the frontend set', async () => {
    const overlay = overlayOn(await standInFrontend(), checkout())

    const outcome = await seedExamples({
      overlay,
      cookieHeader: `${SESSION_COOKIE}=theirs`
    })

    expect(outcome.setCookies).toEqual(['known-journeys=one; Path=/'])
  })

  it('names the shape and the refused step when a seeder step is refused', async () => {
    const overlay = overlayOn(
      await standInFrontend({ refuseSteps: true }),
      checkout()
    )

    const outcome = await seedExamples({ overlay, cookieHeader: '' })

    expect(outcome.failure).toBe(
      'Seeding shape draft failed: step one was rejected (400)'
    )
    expect(outcome.setCookies).toContain('known-journeys=one; Path=/')
  })
})

describe('#seederFileOf', () => {
  it('chooses the kept seeder for a set whose checkout has none of its own', () => {
    const dir = checkout()

    const file = seederFileOf({
      set: 'germinal-products',
      checkoutDir: dir
    })

    expect(path.basename(file)).toBe('germinal-seed-notification.mjs')
    expect(fs.existsSync(file)).toBe(true)
  })

  it("chooses the checkout's own seeder for a set that has one", () => {
    const dir = checkout()

    const file = seederFileOf({ set: 'live-animals', checkoutDir: dir })

    expect(file).toBe(
      path.join(dir, 'scripts', 'lighthouse', 'seed-notification.js')
    )
  })
})
