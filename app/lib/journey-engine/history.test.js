import { execFileSync } from 'node:child_process'
import fs from 'node:fs'
import path from 'node:path'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { commitFiles, initRepo } from '../../../test-support/git-repo'
import { removeTempDir } from '../../../test-support/content-folder'

const HISTORY_FILE = 'app/lib/journey-engine/history.js'
const JOURNEY_FILE = 'content/renew/journey.yaml'
const PAGE_FILE = 'content/renew/pages/start.md'

describe('handoff history', () => {
  let repoDir
  let history

  function commitPage(text, message) {
    commitFiles(repoDir, { [PAGE_FILE]: text }, message)
  }

  function startPageHandoff() {
    return history.pageHandoff(
      { id: 'renew' },
      {
        id: 'start',
        path: '/renew/start',
        contentFile: PAGE_FILE,
        handoff: '2026-01-01'
      },
      { exec: execFileSync }
    )
  }

  beforeEach(async () => {
    repoDir = initRepo()
    commitFiles(repoDir, {
      [HISTORY_FILE]: fs.readFileSync(
        path.join(__dirname, 'history.js'),
        'utf8'
      ),
      [JOURNEY_FILE]:
        'id: renew\npages:\n  - id: start\n    handoff: 2026-01-01\n',
      [PAGE_FILE]: 'Handed over copy\n'
    })
    history = await import(path.join(repoDir, HISTORY_FILE))
  })

  afterEach(() => {
    removeTempDir(repoDir)
  })

  it('reads a page as unchanged when its copy is as handed over', () => {
    expect(startPageHandoff().changed).toBe(false)
  })

  it('reads a page as changed once its copy is edited and committed', () => {
    commitPage('Edited copy\n', 'edit')

    expect(startPageHandoff().changed).toBe(true)
  })

  it('reads a page as unchanged when an edit was put back', () => {
    commitPage('Edited copy\n', 'edit')
    commitPage('Handed over copy\n', 'revert')

    expect(startPageHandoff().changed).toBe(false)
  })

  it('reads a page as changed while its copy has uncommitted edits', () => {
    fs.writeFileSync(path.join(repoDir, PAGE_FILE), 'Uncommitted copy\n')

    expect(startPageHandoff()).toMatchObject({
      changed: true,
      uncommitted: true
    })
  })
})
