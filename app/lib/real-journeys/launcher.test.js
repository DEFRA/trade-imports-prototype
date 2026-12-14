const fs = require('fs')
const path = require('path')
import { describe, it, expect, afterEach, vi } from 'vitest'
const { trackTempDirs } = require('../../../test-support/content-folder')
const {
  placeOwnNodeInCache
} = require('../../../test-support/cached-node-runtime')
const {
  initStandInFrontend,
  commitFiles
} = require('../../../test-support/git-repo')
const { runningOverlays } = require('./runtime-record')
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
    pin: head,
    repoDir
  }
}

afterEach(() => {
  removeAll()
  vi.restoreAllMocks()
  vi.unstubAllEnvs()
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

describe(
  '#launch when a running overlay pin changes',
  { timeout: 60000 },
  () => {
    const recordOf = (setup) =>
      JSON.parse(
        fs.readFileSync(path.join(setup.cacheRoot, 'runtime.json'), 'utf8')
      ).overlays[0]

    const writePin = (setup, pin) =>
      fs.writeFileSync(
        path.join(setup.overlaysDir, 'a-set', 'overlay.json'),
        JSON.stringify({ frontend: 'stand', set: 'a-set', pin })
      )

    const launchWhileKitStays = async (setup) => {
      const release = path.join(tempDir('hold'), 'release')
      const launching = launch({
        ...setup,
        pinPollMs: 50,
        kit: {
          ...setup.kit,
          env: { ...setup.kit.env, KIT_STAY_UNTIL_FILE: release }
        }
      })
      await expect
        .poll(() => fs.existsSync(setup.reportFile), { timeout: 20000 })
        .toBe(true)
      return {
        finish: () => {
          fs.writeFileSync(release, '')
          return launching
        }
      }
    }

    it('starts the frontend for the new pin, records its port and pin, and stops the old frontend', async () => {
      const setup = setUp(['a-set'])
      const running = await launchWhileKitStays(setup)
      const old = recordOf(setup)
      const newPin = commitFiles(setup.repoDir, { 'newer.txt': 'newer' })

      writePin(setup, newPin)
      await expect
        .poll(() => recordOf(setup).pin, { timeout: 40000 })
        .toBe(newPin)

      const moved = recordOf(setup)
      expect(moved.port).not.toBe(old.port)
      expect(moved.move).toBeUndefined()
      await expect
        .poll(() => isAnswering(old.port), { timeout: 10000 })
        .toBe(false)
      expect(await isAnswering(moved.port)).toBe(true)
      await running.finish()
    })

    it('names the pin it is moving to in the record while the new pin prepares', async () => {
      const setup = setUp(['a-set'])
      const running = await launchWhileKitStays(setup)
      const newPin = commitFiles(setup.repoDir, { 'newer.txt': 'newer' })

      writePin(setup, newPin)

      await expect
        .poll(() => recordOf(setup).move?.to, { timeout: 40000, interval: 5 })
        .toBe(newPin)
      await running.finish()
    })

    it('stops the frontend it started and leaves the old one serving when the runtime record cannot be written', async () => {
      const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
      const portFile = path.join(tempDir('port'), 'port.txt')
      vi.stubEnv('STAND_IN_PORT_FILE', portFile)
      const setup = setUp(['a-set'])
      const running = await launchWhileKitStays(setup)
      const old = recordOf(setup)
      const newPin = commitFiles(setup.repoDir, {
        'index.js': `import { createServer } from 'node:http'
import { writeFileSync } from 'node:fs'
createServer((req, res) => res.end('stand-in frontend')).listen(
  Number(process.env.PORT),
  process.env.HOST,
  () => writeFileSync(process.env.STAND_IN_PORT_FILE, process.env.PORT)
)
`
      })

      writePin(setup, newPin)
      await expect
        .poll(() => recordOf(setup).move?.to, { timeout: 40000, interval: 5 })
        .toBe(newPin)
      const pendingRecord = path.join(setup.cacheRoot, 'runtime.json.pending')
      fs.mkdirSync(pendingRecord)
      await expect
        .poll(() => fs.existsSync(portFile), { timeout: 40000, interval: 5 })
        .toBe(true)
      const newPort = Number(fs.readFileSync(portFile, 'utf8'))

      await expect
        .poll(() => isAnswering(newPort), { timeout: 10000 })
        .toBe(false)
      await expect
        .poll(
          () =>
            warn.mock.calls.some(([line]) =>
              String(line).includes(
                `Overlay a-set could not move from pin ${old.pin} to ${newPin}`
              )
            ),
          { timeout: 10000 }
        )
        .toBe(true)
      expect(await isAnswering(old.port)).toBe(true)
      expect(recordOf(setup).pin).toBe(old.pin)
      fs.rmdirSync(pendingRecord)
      await running.finish()
    })

    it('keeps routing to the old frontend and says why when the new pin does not prepare', async () => {
      vi.spyOn(console, 'warn').mockImplementation(() => {})
      const setup = setUp(['a-set'])
      const running = await launchWhileKitStays(setup)
      const old = recordOf(setup)

      writePin(setup, 'b'.repeat(40))
      await expect
        .poll(() => recordOf(setup).move?.failure, { timeout: 40000 })
        .toContain('failed')

      const kept = recordOf(setup)
      expect(kept.error).toBeUndefined()
      expect(kept.pin).toBe(old.pin)
      expect(kept.move.to).toBe('b'.repeat(40))
      expect(
        runningOverlays({
          REAL_JOURNEYS_RECORD: path.join(setup.cacheRoot, 'runtime.json')
        })
      ).toEqual([expect.objectContaining({ id: 'a-set', port: old.port })])
      expect(await isAnswering(old.port)).toBe(true)
      await running.finish()
    })
  }
)
