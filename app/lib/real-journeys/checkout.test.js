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
  vi.unstubAllEnvs()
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

  it('installs the dev dependencies the build needs when the prototype runs in production', async () => {
    vi.stubEnv('NODE_ENV', 'production')
    const { repoDir } = initStandInFrontend()
    const pin = commitFiles(
      repoDir,
      {
        'package.json': JSON.stringify({
          name: 'stand-in-frontend',
          version: '1.0.0',
          type: 'module',
          main: 'index.js',
          scripts: {
            'build:frontend': 'test -f node_modules/build-tool/package.json'
          },
          devDependencies: { 'build-tool': 'file:build-tool' }
        }),
        'package-lock.json': JSON.stringify({
          name: 'stand-in-frontend',
          version: '1.0.0',
          lockfileVersion: 3,
          requires: true,
          packages: {
            '': {
              name: 'stand-in-frontend',
              version: '1.0.0',
              devDependencies: { 'build-tool': 'file:build-tool' }
            },
            'build-tool': { version: '1.0.0', dev: true },
            'node_modules/build-tool': {
              resolved: 'build-tool',
              link: true,
              dev: true
            }
          }
        }),
        'build-tool/package.json': JSON.stringify({
          name: 'build-tool',
          version: '1.0.0'
        })
      },
      'build with a dev dependency'
    )

    const { checkoutDir } = await prepareOverlay({
      overlay: overlayAt(pin),
      registry: registryFor(repoDir),
      cacheRoot: cacheWithOwnNode()
    })

    expect(fs.existsSync(path.join(checkoutDir, '.ready'))).toBe(true)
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

  it("runs a pin on the overlay's Node in place of the Node its .nvmrc names", async () => {
    const { repoDir } = initStandInFrontend()
    const pin = commitFiles(repoDir, { '.nvmrc': 'v1.2.3\n' }, 'older node')
    const cacheRoot = tempDir('cache')
    const ownVersion = placeOwnNodeInCache(cacheRoot)

    const { runtime } = await prepareOverlay({
      overlay: { ...overlayAt(pin), node: ownVersion },
      registry: registryFor(repoDir),
      cacheRoot
    })

    expect(runtime.version).toBe(ownVersion)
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
