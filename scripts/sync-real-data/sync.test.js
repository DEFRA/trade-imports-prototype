import fs from 'node:fs'
import path from 'node:path'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
const { trackTempDirs } = require('../../test-support/content-folder')
const { cleanUp } = require('../../test-support/clean-up')
const {
  placeOwnNodeInCache
} = require('../../test-support/cached-node-runtime')
const { commitFiles, git } = require('../../test-support/git-repo')
const {
  fakeRuntimeTarball,
  sha256,
  startNodeDist
} = require('../../test-support/stand-in-node-dist')
const {
  addStandInSetOnBranch,
  initStandInDataFrontend,
  standInRegistry
} = require('../../test-support/stand-in-data-frontend')
const { checkSync, chooseCommitToRead, readRecord, syncAll } = require('./sync')

const GERMINAL_BRANCH = 'stand-in-germinal'
const { tempDir, removeAll } = trackTempDirs()
const servers = []

let cacheRoot
let outRoot

const readJson = (...parts) =>
  JSON.parse(fs.readFileSync(path.join(outRoot, ...parts), 'utf8'))

const exists = (...parts) => fs.existsSync(path.join(outRoot, ...parts))

const syncOptionsFor = (registry) => ({
  registry,
  outRoot,
  cacheRoot,
  print: () => {}
})

const animalsRegistry = (repoDir, sets = { 'live-animals': {} }) =>
  standInRegistry({ cloneUrl: repoDir, sets })

const missingRuntimeDist = async () => {
  const tarball = fakeRuntimeTarball({ tempDir })
  return startNodeDist({ tarball, checksum: sha256(tarball), servers })
}

beforeEach(() => {
  cacheRoot = tempDir('cache')
  placeOwnNodeInCache(cacheRoot)
  outRoot = tempDir('data')
  vi.spyOn(console, 'warn').mockImplementation(() => {})
})

afterEach(async () => {
  await cleanUp({ removeAll, servers })
  vi.restoreAllMocks()
})

describe('#syncAll', { timeout: 60000 }, () => {
  it('writes the frontend-level stub data as the stand-in modules export it and records the commit read', async () => {
    const { repoDir, head } = initStandInDataFrontend()

    await syncAll(syncOptionsFor(animalsRegistry(repoDir)))

    expect(readJson('animals', 'address-book.json')[0].name).toBe('Astra')
    expect(readJson('animals', 'countries.json')).toEqual([
      { code: 'FR', name: 'France' }
    ])
    expect(readJson('animals', 'origin-country-labels.json')).toEqual([
      { code: 'FR', name: 'France' }
    ])
    expect(readJson('animals', 'ports-of-entry.json')[0].name).toBe(
      'Aberdeen Airport'
    )
    expect(readJson('animals', 'transporters.json')[0].id).toBe('t-1')
    expect(readJson('animals', 'document-types.json')).toEqual([
      { value: 'ITAHC', label: 'Health certificate' }
    ])
    expect(readRecord(outRoot, 'animals').frontend.commit).toBe(head)
  })

  it('labels the plants commodity values from the English copy of the page that shows them', async () => {
    const { repoDir } = initStandInDataFrontend({ kind: 'plants' })

    await syncAll(
      syncOptionsFor(
        standInRegistry({
          cloneUrl: repoDir,
          frontendKey: 'plants',
          sets: { 'high-risk-plants': {} }
        })
      )
    )

    expect(
      readJson('plants', 'high-risk-plants', 'commodity-types.json')
    ).toEqual([{ value: 'potatoes', label: 'Potatoes (seed or ware)' }])
    expect(readJson('plants', 'high-risk-plants', 'genera.json')).toEqual([
      { value: 'Pinus', label: 'Pinus (pine)' }
    ])
  })

  it('stops, naming the value and the copy module, when a value has no label', async () => {
    const { repoDir } = initStandInDataFrontend({
      kind: 'plants',
      genusLabels: {}
    })

    await expect(
      syncAll(
        syncOptionsFor(
          standInRegistry({
            cloneUrl: repoDir,
            frontendKey: 'plants',
            sets: { 'high-risk-plants': {} }
          })
        )
      )
    ).rejects.toThrow(
      /commodities\/copy\/copy\.en\.js has no genusLabels\.Pinus/
    )
    expect(exists('plants')).toBe(false)
  })

  it('reads a set not yet on main at its branch head and frontend-level data at the head of main, then both from main once it lands', async () => {
    const { repoDir, head } = initStandInDataFrontend()
    const branchHead = addStandInSetOnBranch(repoDir, {
      branch: GERMINAL_BRANCH,
      setId: 'germinal-products'
    })
    const registry = animalsRegistry(repoDir, {
      'live-animals': {},
      'germinal-products': { branch: GERMINAL_BRANCH }
    })

    await syncAll(syncOptionsFor(registry))
    const whileUnmerged = readRecord(outRoot, 'animals')
    const landed = commitFiles(
      repoDir,
      {
        'src/server/app/sets/germinal-products/journeys/linear/flow/flow.js': `export const sections = []\n`
      },
      'squash merge'
    )
    await syncAll(syncOptionsFor(registry))
    const afterMerge = readRecord(outRoot, 'animals')

    expect(whileUnmerged.frontend.commit).toBe(head)
    expect(whileUnmerged.sets['germinal-products']).toMatchObject({
      commit: branchHead,
      source: GERMINAL_BRANCH
    })
    expect(afterMerge.frontend.commit).toBe(landed)
    expect(afterMerge.sets['germinal-products']).toMatchObject({
      commit: landed,
      source: 'main'
    })
  })

  it('writes the example notification byte for byte, and records none for a set without one', async () => {
    const withExample = initStandInDataFrontend()
    const without = initStandInDataFrontend({ withHappyPath: false })

    await syncAll(syncOptionsFor(animalsRegistry(withExample.repoDir)))
    const written = fs.readFileSync(
      path.join(outRoot, 'animals', 'live-animals', 'happy-path.json'),
      'utf8'
    )
    const source = git(withExample.repoDir, [
      'show',
      'HEAD:src/server/app/sets/live-animals/journeys/linear/flow/fixtures/happy-path.json'
    ])
    const withoutOut = tempDir('data-without')
    await syncAll({
      ...syncOptionsFor(animalsRegistry(without.repoDir)),
      outRoot: withoutOut
    })

    expect(written.trim()).toBe(source)
    expect(
      readRecord(outRoot, 'animals').sets['live-animals'].exampleNotification
    ).toBe('happy-path.json')
    expect(
      readRecord(withoutOut, 'animals').sets['live-animals']
    ).toMatchObject({
      exampleNotification: null,
      files: ['commodity-groups.json']
    })
    expect(
      fs.existsSync(
        path.join(withoutOut, 'animals', 'live-animals', 'happy-path.json')
      )
    ).toBe(false)
  })

  it('runs the stub reader on the Node the commit names, failing at the node runtime step and writing nothing when it cannot be had', async () => {
    const { repoDir, head } = initStandInDataFrontend({ nvmrc: 'v9.9.8\n' })
    const dist = await missingRuntimeDist()

    await expect(
      syncAll({
        ...syncOptionsFor(animalsRegistry(repoDir)),
        distUrl: dist.url
      })
    ).rejects.toThrow(
      new RegExp(
        `animals frontend-level data at ${head} failed at node runtime`
      )
    )
    expect(fs.readdirSync(outRoot)).toEqual([])
  })
})

describe('#checkSync', { timeout: 60000 }, () => {
  it('passes on files the sync wrote and names a file that was edited by hand', async () => {
    const { repoDir } = initStandInDataFrontend()
    const options = syncOptionsFor(animalsRegistry(repoDir))
    await syncAll(options)

    const untouched = await checkSync(options)
    fs.writeFileSync(path.join(outRoot, 'animals', 'countries.json'), '[]\n')
    const afterEdit = await checkSync(options)

    expect(untouched).toEqual([])
    expect(afterEdit).toEqual(['app/data/animals/countries.json'])
  })
})

describe('#chooseCommitToRead', { timeout: 60000 }, () => {
  it('reads the head of main for a set whose flow is on main', () => {
    const { repoDir, head } = initStandInDataFrontend()
    const registry = animalsRegistry(repoDir)

    const choice = chooseCommitToRead({
      cloneUrl: repoDir,
      set: registry.frontends.animals.sets['live-animals']
    })

    expect(choice).toEqual({
      pin: head,
      source: 'main',
      reason: 'the set is on main, so it is read at the head of main'
    })
  })

  it('reads the head of the set branch for a set whose flow is not on main yet', () => {
    const { repoDir } = initStandInDataFrontend()
    const branchHead = addStandInSetOnBranch(repoDir, {
      branch: GERMINAL_BRANCH,
      setId: 'germinal-products'
    })
    const registry = animalsRegistry(repoDir, {
      'germinal-products': { branch: GERMINAL_BRANCH }
    })

    const choice = chooseCommitToRead({
      cloneUrl: repoDir,
      set: registry.frontends.animals.sets['germinal-products']
    })

    expect(choice).toEqual({
      pin: branchHead,
      source: GERMINAL_BRANCH,
      reason: `the set is not on main yet, so it is read at the head of ${GERMINAL_BRANCH}`
    })
  })
})
