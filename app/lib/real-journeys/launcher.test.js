const fs = require('fs')
const path = require('path')
import { describe, it, expect, afterEach, vi } from 'vitest'
const { trackTempDirs } = require('../../../test-support/content-folder')
const {
  placeOwnNodeInCache
} = require('../../../test-support/cached-node-runtime')
const { initStandInFrontend } = require('../../../test-support/git-repo')
const { launch } = require('./launcher')
const { isAnswering } = require('./port-probe')

const STAND_IN_KIT = path.join(
  __dirname,
  '..',
  '..',
  '..',
  'test-support',
  'stand-in-kit.js'
)
const { tempDir, track, removeAll } = trackTempDirs()

const withOverlays = (folders, pin) => {
  const overlaysDir = tempDir('overlays')
  for (const folder of folders) {
    fs.mkdirSync(path.join(overlaysDir, folder))
    fs.writeFileSync(
      path.join(overlaysDir, folder, 'overlay.json'),
      JSON.stringify({ frontend: 'stand', set: 'a-set', pin })
    )
  }
  return overlaysDir
}

const setUp = (folders) => {
  const { repoDir, head } = initStandInFrontend()
  track(repoDir)
  const cacheRoot = tempDir('cache')
  placeOwnNodeInCache(cacheRoot)
  const reportFile = path.join(tempDir('report'), 'report.json')
  return {
    cacheRoot,
    reportFile,
    overlaysDir: withOverlays(folders, head),
    registry: {
      frontends: {
        stand: {
          cloneUrl: repoDir,
          sets: { 'a-set': { flow: 'flow/flow.js' } }
        }
      }
    },
    kit: {
      command: process.execPath,
      args: [STAND_IN_KIT],
      env: { KIT_REPORT: reportFile }
    },
    pin: head
  }
}

afterEach(() => {
  removeAll()
  vi.restoreAllMocks()
})

describe('#launch', { timeout: 30000 }, () => {
  it('starts every good overlay frontend before the Kit and records id, frontend, pin and port', async () => {
    const setup = setUp(['a-set'])

    const exitCode = await launch(setup)

    const report = JSON.parse(fs.readFileSync(setup.reportFile, 'utf8'))
    expect(exitCode).toBe(0)
    expect(report.overlays).toEqual([
      expect.objectContaining({
        id: 'a-set',
        frontend: 'stand',
        pin: setup.pin,
        setBase: '/a-set',
        answeredWhenKitStarted: true,
        port: expect.any(Number)
      })
    ])
  })

  it('records the overlays folder it was given for each running overlay', async () => {
    const setup = setUp(['a-set'])

    await launch(setup)

    const report = JSON.parse(fs.readFileSync(setup.reportFile, 'utf8'))
    expect(report.overlays[0].overlaysDir).toBe(setup.overlaysDir)
  })

  it('stops every frontend when the Kit command exits', async () => {
    const setup = setUp(['a-set'])
    await launch(setup)
    const { port } = JSON.parse(fs.readFileSync(setup.reportFile, 'utf8'))
      .overlays[0]

    await expect.poll(() => isAnswering(port), { timeout: 10000 }).toBe(false)
  })

  it('refuses the second overlay of a set and names both folders in the record', async () => {
    vi.spyOn(console, 'warn').mockImplementation(() => {})
    const setup = setUp(['a-first', 'b-second'])

    await launch(setup)

    const report = JSON.parse(fs.readFileSync(setup.reportFile, 'utf8'))
    const second = report.overlays.find((overlay) => overlay.id === 'b-second')
    expect(second.error).toContain('a-first')
    expect(second.error).toContain('b-second')
    expect(second.port).toBeUndefined()
  })

  it('prepares nothing and starts no frontend in Kit-only mode', async () => {
    const setup = setUp(['a-set'])

    const exitCode = await launch({
      ...setup,
      kitOnly: true,
      kit: {
        command: process.execPath,
        args: ['-e', 'process.exit(0)'],
        env: {}
      }
    })

    expect(exitCode).toBe(0)
    expect(fs.existsSync(path.join(setup.cacheRoot, 'checkouts'))).toBe(false)
  })
})
