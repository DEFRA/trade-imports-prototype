const fs = require('fs')
const path = require('path')
import { describe, it, expect, afterEach, vi } from 'vitest'
const { trackTempDirs } = require('../../../test-support/content-folder')
const { cleanUp } = require('../../../test-support/clean-up')
const {
  placeOwnNodeInCache
} = require('../../../test-support/cached-node-runtime')
const {
  DIST_VERSION: VERSION,
  fakeRuntimeTarball,
  startNodeDist,
  sha256
} = require('../../../test-support/stand-in-node-dist')
const { resolveNodeRuntime, runtimeDirOf } = require('./node-runtime')

const { tempDir, removeAll } = trackTempDirs()
const servers = []

afterEach(async () => {
  await cleanUp({ removeAll, servers })
  vi.restoreAllMocks()
  vi.unstubAllEnvs()
})

describe('#resolveNodeRuntime', { timeout: 30000 }, () => {
  it('downloads a missing runtime after checking its checksum', async () => {
    vi.spyOn(console, 'log').mockImplementation(() => {})
    const tarball = fakeRuntimeTarball({ tempDir })
    const dist = await startNodeDist({
      tarball,
      checksum: sha256(tarball),
      servers
    })
    const cacheDir = tempDir('cache')

    const runtime = await resolveNodeRuntime({
      cacheDir,
      nvmrcText: `v${VERSION}\n`,
      distUrl: dist.url
    })

    expect(runtime.version).toBe(VERSION)
    expect(fs.existsSync(path.join(runtime.binDir, 'node'))).toBe(true)
  })

  it('refuses a tarball whose checksum differs and leaves nothing in the cache', async () => {
    vi.spyOn(console, 'log').mockImplementation(() => {})
    const dist = await startNodeDist({
      tarball: fakeRuntimeTarball({ tempDir }),
      checksum: 'f'.repeat(64),
      servers
    })
    const cacheDir = tempDir('cache')

    await expect(
      resolveNodeRuntime({
        cacheDir,
        nvmrcText: VERSION,
        distUrl: dist.url
      })
    ).rejects.toThrow('checksum')
    expect(fs.existsSync(runtimeDirOf(cacheDir, VERSION))).toBe(false)
  })

  it('refuses a cached runtime reporting another version, naming both', async () => {
    const cacheDir = tempDir('cache')
    const ownVersion = placeOwnNodeInCache(cacheDir)
    fs.renameSync(
      runtimeDirOf(cacheDir, ownVersion),
      runtimeDirOf(cacheDir, VERSION)
    )

    await expect(
      resolveNodeRuntime({ cacheDir, nvmrcText: VERSION })
    ).rejects.toThrow(`reports Node ${ownVersion}, but .nvmrc names ${VERSION}`)
  })

  it('returns a matching cached runtime without a request', async () => {
    const dist = await startNodeDist({
      tarball: Buffer.from(''),
      checksum: '',
      servers
    })
    const cacheDir = tempDir('cache')
    const ownVersion = placeOwnNodeInCache(cacheDir)

    const runtime = await resolveNodeRuntime({
      cacheDir,
      nvmrcText: `v${ownVersion}`,
      distUrl: dist.url
    })

    expect(runtime.version).toBe(ownVersion)
    expect(dist.requests).toEqual([])
  })
})

describe('#resolveNodeRuntime in the image', () => {
  it("refuses a checkout whose .nvmrc differs from the image's Node, naming the ARG to change, and downloads nothing", async () => {
    vi.stubEnv('IMAGE_FRONTEND_NODE_VERSION', '26.13.1')
    const dist = await startNodeDist({
      tarball: Buffer.from(''),
      checksum: '',
      servers
    })

    await expect(
      resolveNodeRuntime({
        cacheDir: tempDir('cache'),
        nvmrcText: 'v26.14.0',
        distUrl: dist.url
      })
    ).rejects.toThrow(/26\.14\.0.*26\.13\.1.*FRONTEND_NODE_VERSION/)
    expect(dist.requests).toEqual([])
  })
})
