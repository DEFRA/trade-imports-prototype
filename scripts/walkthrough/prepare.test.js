import fs from 'node:fs'
import path from 'node:path'
import { afterEach, describe, expect, it, vi } from 'vitest'

const { trackTempDirs } = require('../../test-support/content-folder')
const { assetUrlOf, prepareSite } = require('./prepare')

const { tempDir, removeAll } = trackTempDirs()

afterEach(() => {
  removeAll()
  vi.restoreAllMocks()
})

const answering =
  (status, body = 'archive') =>
  async () => ({
    ok: status < 400,
    status,
    arrayBuffer: async () => Buffer.from(body)
  })

const extractingBodyAsIndex = (archiveFile, siteDir) => {
  fs.mkdirSync(siteDir, { recursive: true })
  fs.writeFileSync(
    path.join(siteDir, 'index.html'),
    fs.readFileSync(archiveFile)
  )
}

describe('preparing the walkthroughs site', () => {
  it('names the release asset the walkthroughs workflow publishes', () => {
    expect(assetUrlOf()).toBe(
      'https://github.com/DEFRA/trade-imports-prototype/releases/download/walkthroughs/walkthroughs-site.tgz'
    )
  })

  it('unpacks the fetched asset into the site folder, replacing what was there', async () => {
    const siteDir = path.join(tempDir('site'), 'site')
    fs.mkdirSync(siteDir)
    fs.writeFileSync(path.join(siteDir, 'old.html'), 'old')

    const result = await prepareSite({
      fetchAsset: answering(200, 'the page'),
      extract: extractingBodyAsIndex,
      siteDir
    })

    expect(result.prepared).toBe(true)
    expect(fs.readdirSync(siteDir)).toEqual(['index.html'])
    expect(fs.readFileSync(path.join(siteDir, 'index.html'), 'utf8')).toBe(
      'the page'
    )
  })

  it('leaves no site when the asset is not published', async () => {
    const siteDir = path.join(tempDir('site'), 'site')

    const result = await prepareSite({
      fetchAsset: answering(404),
      extract: extractingBodyAsIndex,
      siteDir
    })

    expect(result).toEqual({ prepared: false, reason: 'status 404' })
    expect(fs.existsSync(siteDir)).toBe(false)
  })

  it('resolves with no site files when the fetch itself rejects', async () => {
    const siteDir = path.join(tempDir('site'), 'site')
    vi.spyOn(console, 'warn').mockImplementation(() => {})

    const result = await prepareSite({
      fetchAsset: () => Promise.reject(new Error('offline')),
      extract: extractingBodyAsIndex,
      siteDir
    })

    expect(result).toEqual({ prepared: false, reason: 'fetch failed' })
    expect(fs.existsSync(siteDir) ? fs.readdirSync(siteDir) : []).toEqual([])
  })

  it('fetches nothing and leaves no site when told to leave it out', async () => {
    const siteDir = path.join(tempDir('site'), 'site')

    const result = await prepareSite({
      fetchAsset: () => {
        throw new Error('fetched')
      },
      siteDir,
      skip: true
    })

    expect(result).toEqual({ prepared: false, reason: 'left out' })
    expect(fs.existsSync(siteDir)).toBe(false)
  })
})
