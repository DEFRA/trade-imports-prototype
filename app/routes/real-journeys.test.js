import fs from 'node:fs'
import path from 'node:path'
import { describe, it, expect, afterEach, beforeEach, vi } from 'vitest'

const { express } = require('../../test-support/kit-dependencies')
const { viewEngine } = require('../../test-support/view-engine')
const { trackTempDirs } = require('../../test-support/content-folder')
const {
  takenFormWithNote,
  requirementsCitingReq1,
  overlayWithPages
} = require('../../test-support/overlay-folder')
const {
  contentJourneyRepo
} = require('../../test-support/content-journey-repo')
const { cleanUp } = require('../../test-support/clean-up')
const { RECORD_ENV } = require('../lib/real-journeys/runtime-record')
const router = require('./real-journeys')

const temp = trackTempDirs()
const { tempDir, removeAll } = temp
const servers = []

const startApp = async (overlays, configure = () => {}) => {
  const recordFile = path.join(tempDir('record'), 'runtime.json')
  fs.writeFileSync(recordFile, JSON.stringify({ overlays }))
  vi.stubEnv(RECORD_ENV, recordFile)
  const app = express()
  configure(app)
  app.use(router)
  const server = await new Promise((resolve) => {
    const listening = app.listen(0, '127.0.0.1', () => resolve(listening))
  })
  servers.push(server)
  return `http://127.0.0.1:${server.address().port}`
}

const overlayWith = (inventoryFile, extra = {}) => ({
  id: 'a-set',
  set: 'a-set',
  setBase: '/a-set',
  seeds: true,
  inventoryFile,
  ...extra
})

beforeEach(() => {
  vi.spyOn(console, 'warn').mockImplementation(() => {})
  vi.spyOn(console, 'error').mockImplementation(() => {})
})

afterEach(async () => {
  await cleanUp({ removeAll, servers })
  vi.restoreAllMocks()
  vi.unstubAllEnvs()
})

const overlayOwningPages = (inventoryFile) => {
  const overlaysDir = tempDir('overlays')
  fs.mkdirSync(path.join(overlaysDir, 'a-set'))
  fs.writeFileSync(
    path.join(overlaysDir, 'a-set', 'journey.yaml'),
    'id: a-set\nname: a-set\nstart: x\npages:\n  - id: x\n'
  )
  return overlayWith(inventoryFile, { overlaysDir })
}

describe.each([
  { owner: 'an overlay', overlayOf: overlayWith },
  { owner: 'an overlay that owns pages', overlayOf: overlayOwningPages }
])('inventory of $owner', ({ overlayOf }) => {
  it('answers 404 when the inventory file is missing', async () => {
    const origin = await startApp([
      overlayOf(path.join(tempDir('inventory'), 'missing.json'))
    ])

    const response = await fetch(`${origin}/tools/real-journeys/a-set`)

    expect(response.status).toBe(404)
  })

  it('answers 502 when the inventory file is corrupt', async () => {
    const inventoryFile = path.join(tempDir('inventory'), 'corrupt.json')
    fs.writeFileSync(inventoryFile, '{ not json')
    const origin = await startApp([overlayOf(inventoryFile)])

    const page = await fetch(`${origin}/tools/real-journeys/a-set`)
    const json = await fetch(
      `${origin}/tools/real-journeys/a-set/inventory.json`
    )

    expect(page.status).toBe(502)
    expect(json.status).toBe(502)
  })
})

describe('seeding an overlay', () => {
  it('answers 502 when the seeder cannot run, instead of crashing', async () => {
    const origin = await startApp([
      overlayWith('unused.json', {
        port: 1,
        checkoutDir: tempDir('checkout'),
        nodeBin: path.join(tempDir('no-node'), 'bin', 'node')
      })
    ])

    const response = await fetch(`${origin}/tools/real-journeys/a-set/seed`, {
      method: 'POST'
    })

    expect(response.status).toBe(502)
    expect(await response.text()).toContain('a-set')
  })
})

const startAppRenderingViews = async (overlays) => {
  const environment = viewEngine({
    layoutDir: tempDir('layout'),
    govukMacros: { govukBackLink: 'back-link' }
  })
  return startApp(overlays, (app) =>
    app.use((req, res, next) => {
      res.render = (view, context) =>
        res.type('html').send(environment.render(`${view}.html`, context))
      next()
    })
  )
}

const PIN = 'a'.repeat(40)

const ledgerEntry = (entry) => ({
  pin: PIN,
  count: 1,
  journeyId: 'n1',
  lastSeen: '2026-12-14T08:00:00.000Z',
  ...entry
})

const overlayWithLedger = () =>
  overlayWithPages({
    temp,
    pin: PIN,
    entries: [takenFormWithNote()],
    files: {
      'requirements.json': requirementsCitingReq1(),
      'pin-bump.json': {
        builtDifferently: [
          {
            page: 'arrival-status',
            fields: ['somethingElse'],
            reason: 'The real page now asks something else.'
          }
        ]
      },
      'ledger.json': {
        entries: [
          ledgerEntry({
            kind: 'refused-answer',
            page: 'arrival-status',
            detail: 'arrivalStatus: Select whether it has arrived'
          }),
          ledgerEntry({
            kind: 'guard-redirect',
            page: 'arrival-status',
            detail: 'commodity-type',
            count: 3
          }),
          ledgerEntry({
            kind: 'placeholder',
            page: 'arrival-status',
            detail: 'arrivalDate',
            fields: ['arrivalDate']
          }),
          ledgerEntry({
            kind: 'kit-only-answer',
            page: 'arrival-status',
            detail: 'note',
            fields: ['note'],
            count: 2
          })
        ]
      }
    }
  })

const textOfList = (html, id) =>
  html
    .match(new RegExp(`id="${id}">([\\s\\S]*?)</(?:ul|div)>`))[1]
    .replace(/<[^>]+>/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()

describe('the ledger of an overlay', () => {
  it('lists each category with its entries, the requirement ids of a not built yet item and the blind spot statement', async () => {
    vi.spyOn(console, 'warn').mockImplementation(() => {})
    const origin = await startAppRenderingViews([
      { ...overlayWithLedger(), frontend: 'a-frontend' }
    ])

    const html = await (
      await fetch(`${origin}/tools/real-journeys/high-risk-plants/ledger`)
    ).text()

    expect(textOfList(html, 'refused-by-the-real-service')).toBe(
      'arrival-status: Answer refused: arrivalStatus: Select whether it has arrived. Seen 1 time. arrival-status: Sent back to commodity-type. Seen 3 times.'
    )
    expect(textOfList(html, 'answered-by-the-prototype')).toBe(
      'arrival-status: a placeholder was posted for arrivalDate. Seen 1 time.'
    )
    expect(textOfList(html, 'not-built-yet')).toMatch(
      /^arrival-status: note\. Needs engineering: .* Answered 2 times\. Requirements: req-1\.$/
    )
    expect(textOfList(html, 'built-differently')).toBe(
      'arrival-status: The real page now asks something else. Let it go, or take it again.'
    )
    expect(textOfList(html, 'ledger-blind-spot')).toContain(
      'rules the backend, PIMS or IPAFFS would refuse'
    )
  })

  it('shows each category heading and says so when a category is empty', async () => {
    const origin = await startAppRenderingViews([
      overlayWith('unused.json', {
        id: 'high-risk-plants',
        pin: PIN,
        overlaysDir: tempDir('overlays')
      })
    ])

    const html = await (
      await fetch(`${origin}/tools/real-journeys/high-risk-plants/ledger`)
    ).text()

    expect(html).toContain('id="refused-by-the-real-service-heading"')
    expect(html).toContain('id="answered-by-the-prototype-heading"')
    expect(html).toContain('id="not-built-yet-heading"')
    expect(html).toContain('id="built-differently-heading"')
    expect(html).toContain('Nothing refused yet.')
  })
})

describe('the Kit-only fields of an overlay', () => {
  it('answers the names a taken page shows that the real page has no control for', async () => {
    vi.spyOn(console, 'warn').mockImplementation(() => {})
    const origin = await startApp([overlayWithLedger()])

    const response = await fetch(
      `${origin}/tools/real-journeys/high-risk-plants/kit-only-fields.json`
    )

    expect(await response.json()).toEqual({ 'arrival-status': ['note'] })
  })

  it('answers 404 for an overlay that is not running', async () => {
    const origin = await startApp([])

    const response = await fetch(
      `${origin}/tools/real-journeys/a-set/kit-only-fields.json`
    )

    expect(response.status).toBe(404)
  })
})

describe('the status of an overlay', () => {
  it('answers the running pin and the pin it is moving to', async () => {
    const origin = await startApp([
      overlayWith('unused.json', {
        pin: 'a'.repeat(40),
        move: { to: 'b'.repeat(40) }
      })
    ])

    const response = await fetch(
      `${origin}/tools/real-journeys/a-set/status.json`
    )

    expect(await response.json()).toEqual({
      overlay: 'a-set',
      pin: 'a'.repeat(40),
      move: { to: 'b'.repeat(40) }
    })
  })

  it('answers why a move failed while the old pin keeps running', async () => {
    const origin = await startApp([
      overlayWith('unused.json', {
        pin: 'a'.repeat(40),
        move: { to: 'b'.repeat(40), failure: 'npm ci failed' }
      })
    ])

    const response = await fetch(
      `${origin}/tools/real-journeys/a-set/status.json`
    )

    expect((await response.json()).move.failure).toBe('npm ci failed')
  })

  it('answers 404 for an overlay that is not running', async () => {
    const origin = await startApp([])

    const response = await fetch(
      `${origin}/tools/real-journeys/a-set/status.json`
    )

    expect(response.status).toBe(404)
  })
})

describe('the adopt read of a content journey', () => {
  const adoptUrl = (origin, journeyId, overlayId = 'a-set') =>
    `${origin}/tools/real-journeys/${overlayId}/adopt/${journeyId}.json`

  const repoWithJourney = () => {
    const repo = contentJourneyRepo()
    temp.track(repo.repoRoot)
    vi.stubEnv('CONTENT_JOURNEY_REPO_ROOT', repo.repoRoot)
    return repo
  }

  it('answers each page of the content journey and its own files', async () => {
    const { journeyId } = repoWithJourney()
    const origin = await startApp([overlayWith('unused.json')])

    const response = await fetch(adoptUrl(origin, journeyId))
    const body = await response.json()

    expect(response.status).toBe(200)
    expect(body).toMatchObject({
      journey: 'old-journey',
      researchRoundOpen: false,
      ownFiles: { hooks: ['app/lib/old-journey/hooks.js'] }
    })
    expect(body.pages.map(({ id }) => id)).toEqual([
      'start',
      'consignment-kind',
      'hub',
      'summary'
    ])
  })

  it('answers 404 for a journey with no content folder', async () => {
    repoWithJourney()
    const origin = await startApp([overlayWith('unused.json')])

    const response = await fetch(adoptUrl(origin, 'missing'))

    expect(response.status).toBe(404)
  })

  it('answers 404 when the journey id is the overlay id', async () => {
    const { journeyId } = repoWithJourney()
    const origin = await startApp([
      overlayWith('unused.json', { id: journeyId, set: journeyId })
    ])

    const response = await fetch(adoptUrl(origin, journeyId, journeyId))

    expect(response.status).toBe(404)
  })

  it('answers 502 and not the git history refusal when a page of the journey cannot be read', async () => {
    const { repoRoot, journeyId } = repoWithJourney()
    const template = path.join(repoRoot, 'app', 'views', journeyId, 'hub.html')
    fs.rmSync(template)
    fs.mkdirSync(template)
    const origin = await startApp([overlayWith('unused.json')])

    const response = await fetch(adoptUrl(origin, journeyId))

    expect(response.status).toBe(502)
    expect(await response.text()).toBe(
      'The content journey old-journey could not be read'
    )
  })

  it('answers 404 for an overlay that is not running', async () => {
    const { journeyId } = repoWithJourney()
    const origin = await startApp([])

    const response = await fetch(adoptUrl(origin, journeyId))

    expect(response.status).toBe(404)
  })

  it('answers 503 and warns once with the overlay, the journey and the error when git cannot be read', async () => {
    const { repoRoot, journeyId } = repoWithJourney()
    const copy = temp.tempDir('no-git')
    fs.cpSync(path.join(repoRoot, 'content'), path.join(copy, 'content'), {
      recursive: true
    })
    vi.stubEnv('CONTENT_JOURNEY_REPO_ROOT', copy)
    const origin = await startApp([overlayWith('unused.json')])

    const response = await fetch(adoptUrl(origin, journeyId))

    expect(response.status).toBe(503)
    expect(
      console.warn.mock.calls.map(([message, error]) => [message, error.name])
    ).toEqual([
      [
        'Overlay a-set: the git history of the content journey old-journey cannot be read',
        'GitHistoryUnreadableError'
      ]
    ])
  })
})
