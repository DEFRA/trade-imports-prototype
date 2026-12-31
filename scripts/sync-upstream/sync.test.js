import fs from 'node:fs'
import path from 'node:path'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { commitFiles, initRepo } from '../../test-support/git-repo'
import { makeTempDir, removeTempDir } from '../../test-support/content-folder'
import { syncUpstream } from './sync'
import { formatSummary } from './summary'

const BASE_FILES = {
  'merged.txt': 'one\ntwo\nthree\nfour\nfive\nsix\nseven\n',
  'clashing.txt': 'alpha\nbeta\ngamma\n',
  'removed.txt': 'to be removed\n',
  'excluded.txt': 'excluded\n',
  'untouched.txt': 'untouched\n'
}

describe('sync:upstream', () => {
  let upstreamDir
  let repoRoot
  let baseCommit

  function readOurs(file) {
    return fs.readFileSync(path.join(repoRoot, file), 'utf8')
  }

  function readRecordedCommit() {
    return JSON.parse(readOurs('upstream.json')).commit
  }

  beforeEach(() => {
    upstreamDir = initRepo()
    baseCommit = commitFiles(upstreamDir, BASE_FILES, 'base')
    repoRoot = makeTempDir('ours')
    for (const [file, text] of Object.entries(BASE_FILES)) {
      fs.writeFileSync(path.join(repoRoot, file), text)
    }
    fs.writeFileSync(
      path.join(repoRoot, 'upstream.json'),
      JSON.stringify({
        repository: 'unused',
        branch: 'main',
        commit: baseCommit,
        excluded: ['excluded.txt']
      })
    )
  })

  afterEach(() => {
    removeTempDir(upstreamDir)
    removeTempDir(repoRoot)
  })

  it('reports nothing new and writes nothing when upstream has not moved', () => {
    const result = syncUpstream({ repoRoot, upstreamDir })

    expect(formatSummary(result, { dryRun: false })).toBe(
      `Upstream has nothing new since ${baseCommit}`
    )
    expect(readRecordedCommit()).toBe(baseCommit)
  })

  it('takes a change upstream made and moves the recorded commit forward', () => {
    const next = commitFiles(upstreamDir, { 'untouched.txt': 'changed\n' })

    const result = syncUpstream({ repoRoot, upstreamDir })

    expect(result.updated).toEqual(['untouched.txt'])
    expect(readOurs('untouched.txt')).toBe('changed\n')
    expect(readRecordedCommit()).toBe(next)
  })

  it('keeps the record of the NRF commit last checked when it moves the recorded commit', () => {
    const nrfChecked = {
      repository: 'https://github.com/DEFRA/nrf-prototypes.git',
      branch: 'main',
      commit: 'a'.repeat(40),
      checkedOn: '2026-12-31'
    }
    const record = JSON.parse(readOurs('upstream.json'))
    fs.writeFileSync(
      path.join(repoRoot, 'upstream.json'),
      JSON.stringify({ ...record, nrfChecked })
    )
    const next = commitFiles(upstreamDir, { 'untouched.txt': 'changed\n' })

    syncUpstream({ repoRoot, upstreamDir })

    const synced = JSON.parse(readOurs('upstream.json'))
    expect(synced.commit).toBe(next)
    expect(synced.nrfChecked).toEqual(nrfChecked)
  })

  it('adds a file upstream added and removes one upstream removed', () => {
    fs.rmSync(path.join(upstreamDir, 'removed.txt'))
    commitFiles(upstreamDir, { 'added.txt': 'new\n' })

    const result = syncUpstream({ repoRoot, upstreamDir })

    expect(result.added).toEqual(['added.txt'])
    expect(result.removed).toEqual(['removed.txt'])
    expect(readOurs('added.txt')).toBe('new\n')
    expect(fs.existsSync(path.join(repoRoot, 'removed.txt'))).toBe(false)
  })

  it('merges changes to different lines of one file without a conflict', () => {
    fs.writeFileSync(
      path.join(repoRoot, 'merged.txt'),
      'ONE\ntwo\nthree\nfour\nfive\nsix\nseven\n'
    )
    commitFiles(upstreamDir, {
      'merged.txt': 'one\ntwo\nthree\nfour\nfive\nsix\nSEVEN\n'
    })

    const result = syncUpstream({ repoRoot, upstreamDir })

    expect(result.conflicts).toEqual([])
    expect(readOurs('merged.txt')).toBe(
      'ONE\ntwo\nthree\nfour\nfive\nsix\nSEVEN\n'
    )
  })

  it('leaves markers and lists the file when both sides changed the same line', () => {
    fs.writeFileSync(
      path.join(repoRoot, 'clashing.txt'),
      'alpha\nours\ngamma\n'
    )
    commitFiles(upstreamDir, { 'clashing.txt': 'alpha\ntheirs\ngamma\n' })

    const result = syncUpstream({ repoRoot, upstreamDir })

    expect(result.conflicts).toEqual([
      { file: 'clashing.txt', reason: '1 conflict with our changes' }
    ])
    expect(readOurs('clashing.txt')).toContain('<<<<<<< ours')
    expect(readOurs('clashing.txt')).toContain('>>>>>>> upstream')
  })

  it('never touches an excluded path but lists it as changed upstream', () => {
    commitFiles(upstreamDir, { 'excluded.txt': 'changed upstream\n' })

    const result = syncUpstream({ repoRoot, upstreamDir })

    expect(result.excludedChanged).toEqual(['excluded.txt'])
    expect(readOurs('excluded.txt')).toBe('excluded\n')
  })

  it('writes nothing in a dry run', () => {
    commitFiles(upstreamDir, {
      'untouched.txt': 'changed\n',
      'added.txt': 'new\n'
    })

    const result = syncUpstream({ repoRoot, upstreamDir, dryRun: true })

    expect(result.updated).toEqual(['untouched.txt'])
    expect(result.added).toEqual(['added.txt'])
    expect(readOurs('untouched.txt')).toBe('untouched\n')
    expect(fs.existsSync(path.join(repoRoot, 'added.txt'))).toBe(false)
    expect(readRecordedCommit()).toBe(baseCommit)
  })
})
