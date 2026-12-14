import fs from 'node:fs'
import path from 'node:path'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
const { trackTempDirs } = require('../../test-support/content-folder')
const { cleanUp } = require('../../test-support/clean-up')
const {
  placeOwnNodeInCache
} = require('../../test-support/cached-node-runtime')
const { commitFiles } = require('../../test-support/git-repo')
const {
  fakeRuntimeTarball,
  sha256,
  startNodeDist
} = require('../../test-support/stand-in-node-dist')
const {
  initStandInDataFrontend,
  moveStandInMainOn,
  standInRegistry
} = require('../../test-support/stand-in-data-frontend')
const { movePin } = require('./pin-move')
const { readRecord, syncAll } = require('./sync')

const { tempDir, removeAll } = trackTempDirs()
const servers = []

let cacheRoot
let outRoot
let overlaysDir
let printed
let printedErrors

const overlayFile = () => path.join(overlaysDir, 'live-animals', 'overlay.json')

const pinOnOverlay = () =>
  JSON.parse(fs.readFileSync(overlayFile(), 'utf8')).pin

const writeOverlayAt = (pin) => {
  fs.mkdirSync(path.dirname(overlayFile()), { recursive: true })
  fs.writeFileSync(
    overlayFile(),
    JSON.stringify({ frontend: 'animals', set: 'live-animals', pin })
  )
}

const registryFor = (repoDir) =>
  standInRegistry({ cloneUrl: repoDir, sets: { 'live-animals': {} } })

const pinMove = (options) =>
  movePin({
    overlaysDir,
    outRoot,
    cacheRoot,
    print: (line) => printed.push(line),
    printError: (...parts) => printedErrors.push(parts),
    ...options
  })

const groupsFile = () =>
  path.join(outRoot, 'animals', 'live-animals', 'commodity-groups.json')

beforeEach(() => {
  cacheRoot = tempDir('cache')
  placeOwnNodeInCache(cacheRoot)
  outRoot = tempDir('data')
  overlaysDir = tempDir('overlays')
  printed = []
  printedErrors = []
  vi.spyOn(console, 'warn').mockImplementation(() => {})
})

afterEach(async () => {
  await cleanUp({ removeAll, servers })
  vi.restoreAllMocks()
})

describe('#movePin', { timeout: 60000 }, () => {
  it('syncs the set at the new pin when the pin moves', async () => {
    const { repoDir, head } = initStandInDataFrontend()
    writeOverlayAt(head)
    const newHead = moveStandInMainOn(repoDir, { commodityCode: '0103' })

    const exitCode = await pinMove({
      registry: registryFor(repoDir),
      setId: 'live-animals'
    })

    expect(exitCode).toBe(0)
    expect(pinOnOverlay()).toBe(newHead)
    expect(readRecord(outRoot, 'animals').sets['live-animals'].commit).toBe(
      newHead
    )
    expect(JSON.parse(fs.readFileSync(groupsFile(), 'utf8'))[0].code).toBe(
      '0103'
    )
  })

  it('syncs nothing when the pin has not moved', async () => {
    const { repoDir, head } = initStandInDataFrontend()
    writeOverlayAt(head)

    const exitCode = await pinMove({
      registry: registryFor(repoDir),
      setId: 'live-animals'
    })

    expect(exitCode).toBe(0)
    expect(fs.readdirSync(outRoot)).toEqual([])
    expect(printed).toEqual([`live-animals: pin unchanged at ${head} (main)`])
  })

  it('leaves the synced data as it was, exits 0 and prints one decision line when the sync fails after a pin move', async () => {
    const { repoDir, head } = initStandInDataFrontend()
    const registry = registryFor(repoDir)
    await syncAll({ registry, outRoot, cacheRoot, print: () => {} })
    writeOverlayAt(head)
    const groupsBefore = fs.readFileSync(groupsFile(), 'utf8')
    const recordBefore = readRecord(outRoot, 'animals')
    const newHead = commitFiles(
      repoDir,
      { '.nvmrc': 'v9.9.8\n' },
      'asks for a Node nobody has'
    )
    const tarball = fakeRuntimeTarball({ tempDir })
    const dist = await startNodeDist({
      tarball,
      checksum: sha256(tarball),
      servers
    })

    const exitCode = await pinMove({
      registry,
      setId: 'live-animals',
      distUrl: dist.url
    })

    const decisionLines = printed.filter((line) =>
      line.includes('npm run data:sync')
    )
    expect(exitCode).toBe(0)
    expect(pinOnOverlay()).toBe(newHead)
    expect(fs.readFileSync(groupsFile(), 'utf8')).toBe(groupsBefore)
    expect(readRecord(outRoot, 'animals')).toEqual(recordBefore)
    expect(decisionLines).toEqual([
      `live-animals: pinned ${newHead}, but its synced data stays at ${head}. Run npm run data:sync to refresh it.`
    ])
    expect(printedErrors).toHaveLength(1)
    const [message, failure] = printedErrors[0]
    expect(message).toBe(
      `Could not sync live-animals at the new pin ${newHead}`
    )
    expect(failure).toBeInstanceOf(Error)
    expect(failure.message).toContain('9.9.8')
  })

  it('exits 1 naming the set, with the error, and syncs nothing when the overlay cannot be written', async () => {
    const { repoDir } = initStandInDataFrontend()

    const exitCode = await pinMove({
      registry: registryFor(repoDir),
      setId: 'no-such-set'
    })

    expect(exitCode).toBe(1)
    expect(printedErrors).toHaveLength(1)
    const [message, error] = printedErrors[0]
    expect(message).toBe('Could not write the overlay for no-such-set')
    expect(error.message).toMatch(/no-such-set/)
    expect(fs.readdirSync(outRoot)).toEqual([])
    expect(fs.readdirSync(overlaysDir)).toEqual([])
  })
})
