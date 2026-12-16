import fs from 'node:fs'
import path from 'node:path'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
const { trackTempDirs } = require('../../test-support/content-folder')
const {
  placeOwnNodeInCache
} = require('../../test-support/cached-node-runtime')
const { git } = require('../../test-support/git-repo')
const {
  initStandInDataFrontend
} = require('../../test-support/stand-in-data-frontend')
const {
  main,
  readSnapshotData,
  refuseFilesWrittenByBothScopes
} = require('./snapshot-read')

const { tempDir, removeAll } = trackTempDirs()

let outDir
let cacheRoot

const readText = (...parts) =>
  fs.readFileSync(path.join(outDir, ...parts), 'utf8')

const readJson = (...parts) => JSON.parse(readText(...parts))

const outputFileNamesUnder = (folder) =>
  fs
    .readdirSync(path.join(outDir, folder), { recursive: true })
    .filter((file) => fs.statSync(path.join(outDir, folder, file)).isFile())
    .sort()

const readFrom = ({ repoDir, frontendKey, setId }) =>
  readSnapshotData({
    treeDir: repoDir,
    outDir,
    frontendKey,
    setId,
    commit: 'abc1234',
    cacheRoot
  })

const removeFromRepo = (repoDir, file) => {
  git(repoDir, ['rm', '--quiet', file])
  git(repoDir, ['commit', '--quiet', '--message', `remove ${file}`])
}

beforeEach(() => {
  outDir = tempDir('snapshot-out')
  cacheRoot = tempDir('cache')
  placeOwnNodeInCache(cacheRoot)
})

afterEach(() => {
  removeAll()
  vi.restoreAllMocks()
})

describe('#readSnapshotData', { timeout: 60000 }, () => {
  it('writes the animals frontend-level data and the live animals set data into one data folder', async () => {
    const { repoDir } = initStandInDataFrontend()

    await readFrom({ repoDir, frontendKey: 'animals', setId: 'live-animals' })

    expect(outputFileNamesUnder('data')).toEqual([
      'address-book.json',
      'commodity-groups.json',
      'countries.json',
      'document-types.json',
      'happy-path.json',
      'origin-countries.json',
      'origin-country-labels.json',
      'ports-of-entry.json',
      'transporters.json'
    ])
    expect(readJson('data', 'document-types.json')).toEqual([
      { value: 'ITAHC', label: 'Health certificate' }
    ])
    expect(readJson('data', 'commodity-groups.json')[0].code).toBe('0102')
  })

  it('writes the plants frontend-level data and the high-risk plants set data into one data folder', async () => {
    const { repoDir } = initStandInDataFrontend({ kind: 'plants' })

    await readFrom({
      repoDir,
      frontendKey: 'plants',
      setId: 'high-risk-plants'
    })

    expect(outputFileNamesUnder('data')).toEqual([
      'address-book.json',
      'categories.json',
      'commodity-types.json',
      'countries.json',
      'genera.json',
      'happy-path.json',
      'origin-constraints.json',
      'origin-countries.json',
      'ports-of-entry.json'
    ])
    expect(readJson('data', 'genera.json')).toEqual([
      { value: 'Pinus', label: 'Pinus (pine)' }
    ])
  })

  it('stops, naming the value and the copy file, when a value has no label', async () => {
    const { repoDir } = initStandInDataFrontend({
      kind: 'plants',
      genusLabels: {}
    })

    await expect(
      readFrom({ repoDir, frontendKey: 'plants', setId: 'high-risk-plants' })
    ).rejects.toThrow(
      /commodities\/copy\/copy\.en\.js has no genusLabels\.Pinus/
    )
  })

  it('writes the frontend stylesheet without GOV.UK Frontend or MOJ rules, and copies each image under the client folder', async () => {
    const { repoDir } = initStandInDataFrontend()

    await readFrom({ repoDir, frontendKey: 'animals', setId: 'live-animals' })

    expect(outputFileNamesUnder('assets')).toEqual([
      'application.css',
      'images/logo.svg'
    ])
    expect(readText('assets', 'application.css')).toMatch(
      /\.app-banner \{\n {2}color: #ca3535;\n\}\n@media \(min-width: 40\.0625em\) \{\n {2}\.app-banner \{\n {4}margin: 0;\n {2}\}\n\}$/
    )
    expect(readText('assets', 'application.css')).not.toMatch(/govuk-|moj-/)
    expect(readText('assets', 'images', 'logo.svg')).toBe(
      '<svg xmlns="http://www.w3.org/2000/svg"></svg>'
    )
  })

  it('writes the stylesheet and copies no images for a frontend with no images folder', async () => {
    const { repoDir } = initStandInDataFrontend()
    removeFromRepo(repoDir, 'src/client/images/logo.svg')

    await readFrom({ repoDir, frontendKey: 'animals', setId: 'live-animals' })

    expect(outputFileNamesUnder('assets')).toEqual(['application.css'])
  })

  it('stops, naming the stylesheet, when the frontend has none', async () => {
    const { repoDir } = initStandInDataFrontend()
    removeFromRepo(repoDir, 'src/client/stylesheets/application.scss')

    await expect(
      readFrom({ repoDir, frontendKey: 'animals', setId: 'live-animals' })
    ).rejects.toThrow(/application\.scss/)
  })
})

describe('#refuseFilesWrittenByBothScopes', () => {
  const subject = {
    frontendKey: 'animals',
    setId: 'live-animals',
    commit: 'abc1234'
  }

  it('stops, naming both scopes, the file and the commit, when frontend-level data and set data write one file', () => {
    expect(() =>
      refuseFilesWrittenByBothScopes({
        frontendFiles: { 'countries.json': '[]', 'ports-of-entry.json': '[]' },
        setFiles: { 'commodity-groups.json': '[]', 'countries.json': '[]' },
        subject
      })
    ).toThrow(
      new Error(
        'animals frontend-level data and set live-animals data both write countries.json at abc1234.'
      )
    )
  })

  it('accepts frontend-level data and set data that write different files', () => {
    expect(
      refuseFilesWrittenByBothScopes({
        frontendFiles: { 'countries.json': '[]' },
        setFiles: { 'commodity-groups.json': '[]' },
        subject
      })
    ).toBeUndefined()
  })
})

describe('#main', { timeout: 60000 }, () => {
  let errors

  beforeEach(() => {
    errors = []
    vi.spyOn(console, 'error').mockImplementation((...args) =>
      errors.push(args)
    )
    vi.spyOn(console, 'warn').mockImplementation(() => {})
  })

  it('returns 1 with the usage text when an argument is missing', async () => {
    const exitCode = await main(['tree', outDir, 'animals', 'live-animals'])

    expect(exitCode).toBe(1)
    expect(errors).toEqual([
      [
        'Usage: snapshot-read.js <treeDir> <outDir> <frontendKey> <setId> <commit>'
      ]
    ])
  })

  it('returns 1, logging the frontend key, the set, the commit and the error with its cause, when the read fails', async () => {
    const treeDir = tempDir('tree-without-nvmrc')

    const exitCode = await main([
      treeDir,
      outDir,
      'animals',
      'live-animals',
      'abc1234'
    ])

    expect(exitCode).toBe(1)
    expect(errors).toHaveLength(1)
    const [message, error] = errors[0]
    expect(message).toBe(
      'Snapshot read failed for animals set live-animals at abc1234'
    )
    expect(error.message).toMatch(/node runtime/)
    expect(error.cause.code).toBe('ENOENT')
  })
})
