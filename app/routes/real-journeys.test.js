import fs from 'node:fs'
import path from 'node:path'
import { describe, it, expect, afterEach, beforeEach, vi } from 'vitest'

const { express } = require('../../test-support/kit-dependencies')
const { trackTempDirs } = require('../../test-support/content-folder')
const { cleanUp } = require('../../test-support/clean-up')
const { RECORD_ENV } = require('../lib/real-journeys/runtime-record')
const router = require('./real-journeys')

const { tempDir, removeAll } = trackTempDirs()
const servers = []

const startApp = async (overlays) => {
  const recordFile = path.join(tempDir('record'), 'runtime.json')
  fs.writeFileSync(recordFile, JSON.stringify({ overlays }))
  vi.stubEnv(RECORD_ENV, recordFile)
  const app = express()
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
