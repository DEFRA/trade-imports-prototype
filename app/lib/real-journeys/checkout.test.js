const fs = require('fs')
const path = require('path')
import { describe, it, expect, afterEach, vi } from 'vitest'
const { trackTempDirs } = require('../../../test-support/content-folder')
const {
  git,
  commitFiles,
  initStandInFrontend
} = require('../../../test-support/git-repo')
const { fetchPin, extractPin, atStep, bareRepoOf } = require('./checkout')

const { tempDir, removeAll } = trackTempDirs()

afterEach(() => {
  removeAll()
  vi.restoreAllMocks()
})

describe('#fetchPin and #extractPin', { timeout: 30000 }, () => {
  it('fetches a commit on a side branch by sha and extracts that commit', () => {
    const { repoDir } = initStandInFrontend()
    git(repoDir, ['checkout', '--quiet', '-b', 'side'])
    const pin = commitFiles(repoDir, { 'side-only.txt': 'side' }, 'side')
    git(repoDir, ['checkout', '--quiet', 'main'])
    const checkoutDir = tempDir('extracted')

    const bareRepo = fetchPin({
      bareRepo: bareRepoOf(tempDir('cache'), 'stand'),
      cloneUrl: repoDir,
      commit: pin
    })
    extractPin({ bareRepo, pin, checkoutDir })

    expect(
      fs.readFileSync(path.join(checkoutDir, 'side-only.txt'), 'utf8')
    ).toBe('side')
  })

  it('writes only the contents of a path inside the commit into the target', () => {
    const { repoDir } = initStandInFrontend()
    const commit = commitFiles(repoDir, {
      'data/one.json': '1',
      'data/deeper/two.json': '2',
      'elsewhere.txt': 'other'
    })
    const bareRepo = fetchPin({
      bareRepo: path.join(tempDir('bare'), 'origin.git'),
      cloneUrl: repoDir,
      commit
    })
    const checkoutDir = tempDir('extracted')

    extractPin({ bareRepo, pin: commit, checkoutDir, pathInPin: 'data' })

    expect(fs.readdirSync(checkoutDir).sort()).toEqual(['deeper', 'one.json'])
  })
})

describe('#atStep', { timeout: 30000 }, () => {
  it('refuses a commit the origin lacks, naming the subject and the fetch step', async () => {
    vi.spyOn(console, 'warn').mockImplementation(() => {})
    const { repoDir } = initStandInFrontend()
    const missingPin = 'b'.repeat(40)

    await expect(
      atStep('fetch', `stand at ${missingPin}`, () =>
        fetchPin({
          bareRepo: bareRepoOf(tempDir('cache'), 'stand'),
          cloneUrl: repoDir,
          commit: missingPin
        })
      )
    ).rejects.toThrow(`Preparing stand at ${missingPin} failed at fetch`)
  })
})

describe('#bareRepoOf', () => {
  it('keeps one bare repository for each frontend', () => {
    expect(bareRepoOf('/cache', 'plants')).toBe('/cache/git/plants.git')
  })
})
