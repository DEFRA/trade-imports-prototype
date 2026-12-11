const fs = require('fs')
const path = require('path')
import { describe, it, expect, afterEach, vi } from 'vitest'
const { trackTempDirs } = require('../../../test-support/content-folder')
const {
  placeOwnNodeInCache
} = require('../../../test-support/cached-node-runtime')
const {
  git,
  commitFiles,
  initStandInFrontend
} = require('../../../test-support/git-repo')
const { prepareOverlay } = require('./checkout')

const { tempDir, removeAll } = trackTempDirs()

const registryFor = (origin) => ({
  frontends: {
    stand: {
      cloneUrl: origin,
      sets: { 'a-set': { flow: 'flow/flow.js' } }
    }
  }
})

const overlayAt = (pin) => ({
  id: 'a-set',
  frontend: 'stand',
  set: 'a-set',
  pin
})

const cacheWithOwnNode = () => {
  const cacheRoot = tempDir('cache')
  placeOwnNodeInCache(cacheRoot)
  return cacheRoot
}

afterEach(() => {
  removeAll()
  vi.restoreAllMocks()
})

describe('#prepareOverlay', { timeout: 30000 }, () => {
  it('fetches a pin on a side branch by commit and extracts that commit', async () => {
    const { repoDir } = initStandInFrontend()
    git(repoDir, ['checkout', '--quiet', '-b', 'side'])
    const pin = commitFiles(repoDir, { 'side-only.txt': 'side' }, 'side')
    git(repoDir, ['checkout', '--quiet', 'main'])
    const cacheRoot = cacheWithOwnNode()

    const { checkoutDir, inventoryFile } = await prepareOverlay({
      overlay: overlayAt(pin),
      registry: registryFor(repoDir),
      cacheRoot
    })

    expect(
      fs.readFileSync(path.join(checkoutDir, 'side-only.txt'), 'utf8')
    ).toBe('side')
    expect(JSON.parse(fs.readFileSync(inventoryFile, 'utf8'))).toEqual([
      { section: 'only', id: 'first', slug: 'first', order: 1 }
    ])
  })

  it('refuses a commit the origin lacks, naming the overlay and the pin', async () => {
    vi.spyOn(console, 'warn').mockImplementation(() => {})
    const { repoDir } = initStandInFrontend()
    const missingPin = 'b'.repeat(40)

    await expect(
      prepareOverlay({
        overlay: overlayAt(missingPin),
        registry: registryFor(repoDir),
        cacheRoot: cacheWithOwnNode()
      })
    ).rejects.toThrow(
      `Preparing overlay a-set (stand at ${missingPin}) failed at fetch`
    )
  })

  it('does not fetch again once a pin is ready', async () => {
    const { repoDir, head } = initStandInFrontend()
    const cacheRoot = cacheWithOwnNode()
    const registry = registryFor(repoDir)
    await prepareOverlay({ overlay: overlayAt(head), registry, cacheRoot })

    const unreachableOrigin = path.join(repoDir, 'gone')
    const second = await prepareOverlay({
      overlay: overlayAt(head),
      registry: registryFor(unreachableOrigin),
      cacheRoot
    })

    expect(fs.existsSync(path.join(second.checkoutDir, '.ready'))).toBe(true)
  })
})
