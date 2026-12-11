const crypto = require('crypto')
const { execFileSync } = require('child_process')
const fs = require('fs')
const http = require('http')
const os = require('os')
const path = require('path')
import { describe, it, expect, afterEach, vi } from 'vitest'
const { trackTempDirs } = require('../../../test-support/content-folder')
const { cleanUp } = require('../../../test-support/clean-up')
const {
  placeOwnNodeInCache
} = require('../../../test-support/cached-node-runtime')
const { resolveNodeRuntime, runtimeDirOf } = require('./node-runtime')

const VERSION = '9.9.9'
const TARBALL = `node-v${VERSION}-${os.platform()}-${os.arch()}.tar.gz`
const { tempDir, removeAll } = trackTempDirs()
const servers = []

const fakeRuntimeTarball = () => {
  const source = tempDir('runtime-source')
  const root = path.join(source, `node-v${VERSION}`)
  fs.mkdirSync(path.join(root, 'bin'), { recursive: true })
  fs.writeFileSync(
    path.join(root, 'bin', 'node'),
    `#!/bin/sh\necho v${VERSION}\n`,
    { mode: 0o755 }
  )
  const archive = path.join(source, 'node.tar.gz')
  execFileSync('tar', ['-czf', archive, '-C', source, `node-v${VERSION}`])
  return fs.readFileSync(archive)
}

const startNodeDist = async ({ tarball, checksum }) => {
  const requests = []
  const server = http.createServer((req, res) => {
    requests.push(req.url)
    if (req.url === `/v${VERSION}/${TARBALL}`) {
      res.end(tarball)
    } else if (req.url === `/v${VERSION}/SHASUMS256.txt`) {
      res.end(`${checksum}  ${TARBALL}\n`)
    } else {
      res.statusCode = 404
      res.end()
    }
  })
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve))
  servers.push(server)
  return { url: `http://127.0.0.1:${server.address().port}`, requests }
}

const sha256 = (buffer) =>
  crypto.createHash('sha256').update(buffer).digest('hex')

afterEach(async () => {
  await cleanUp({ removeAll, servers })
  vi.restoreAllMocks()
  vi.unstubAllEnvs()
})

describe('#resolveNodeRuntime', { timeout: 30000 }, () => {
  it('downloads a missing runtime after checking its checksum', async () => {
    vi.spyOn(console, 'log').mockImplementation(() => {})
    const tarball = fakeRuntimeTarball()
    const dist = await startNodeDist({ tarball, checksum: sha256(tarball) })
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
      tarball: fakeRuntimeTarball(),
      checksum: 'f'.repeat(64)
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
    const dist = await startNodeDist({ tarball: Buffer.from(''), checksum: '' })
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
    const dist = await startNodeDist({ tarball: Buffer.from(''), checksum: '' })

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
