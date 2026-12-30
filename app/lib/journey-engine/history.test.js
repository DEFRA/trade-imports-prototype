import { execFileSync } from 'node:child_process'
import fs from 'node:fs'
import path from 'node:path'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { commitFiles, initRepo } from '../../../test-support/git-repo'
import { removeTempDir } from '../../../test-support/content-folder'

const HISTORY_FILE = 'app/lib/journey-engine/history.js'
const JOURNEY_FILE = 'content/renew/journey.yaml'
const PAGE_FILE = 'content/renew/pages/start.md'
const VARIANT_FILE = 'content/renew/pages/start~short.md'
const CHANGES_FILE = 'app/lib/journey-engine/handoff-changes.js'
const YAML_FILE = 'app/lib/journey-engine/yaml.js'
const REAL_REPO_ROOT = path.join(__dirname, '../../..')
const HANDED_OVER_JOURNEY =
  'id: renew\npages:\n  - id: start\n    next: years\n    handoff: 2026-01-01\n  - id: years\n    next: end\n'

describe('handoff history', () => {
  let repoDir
  let history

  function commitPage(text, message) {
    commitFiles(repoDir, { [PAGE_FILE]: text }, message)
  }

  function commitDatedJourney(
    files = { 'content/dated/journey.yaml': 'id: dated\npages: []\n' }
  ) {
    commitFiles(repoDir, files, 'dated journey', {
      committedAt: '2020-03-04T10:00:00Z'
    })
  }

  function handOverWithVariant() {
    commitFiles(
      repoDir,
      {
        [JOURNEY_FILE]: HANDED_OVER_JOURNEY.replace('2026-01-01', '2026-01-02'),
        [VARIANT_FILE]: 'Short copy\n'
      },
      'hand over with a variant'
    )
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
      [CHANGES_FILE]: fs.readFileSync(
        path.join(__dirname, 'handoff-changes.js'),
        'utf8'
      ),
      [YAML_FILE]: fs.readFileSync(path.join(__dirname, 'yaml.js'), 'utf8'),
      [JOURNEY_FILE]: HANDED_OVER_JOURNEY,
      [PAGE_FILE]: 'Handed over copy\n'
    })
    fs.symlinkSync(
      path.join(REAL_REPO_ROOT, 'node_modules'),
      path.join(repoDir, 'node_modules')
    )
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

  it('reads a page as changed when its rules in journey.yaml change after the handoff', () => {
    commitFiles(repoDir, {
      [JOURNEY_FILE]: HANDED_OVER_JOURNEY.replace('next: years', 'next: end')
    })

    expect(startPageHandoff().changed).toBe(true)
  })

  it.each([
    [
      'only another page',
      HANDED_OVER_JOURNEY.replace('next: end', 'next: finish')
    ],
    ['a comment', `# a comment\n${HANDED_OVER_JOURNEY}`],
    ['a blank line', `\n${HANDED_OVER_JOURNEY}`]
  ])(
    'reads a page as unchanged when %s in journey.yaml changes',
    (_, journeyText) => {
      commitFiles(repoDir, { [JOURNEY_FILE]: journeyText })

      expect(startPageHandoff().changed).toBe(false)
    }
  )

  it('reads a page as changed, and warns, when journey.yaml can no longer be parsed', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
    fs.writeFileSync(
      path.join(repoDir, JOURNEY_FILE),
      `${HANDED_OVER_JOURNEY}  broken: [unclosed\n`
    )

    const { changed } = startPageHandoff()

    expect({
      changed,
      warned: warn.mock.calls.some(([message]) =>
        message.includes('journey.yaml of renew for page start at working tree')
      )
    }).toEqual({ changed: true, warned: true })
    warn.mockRestore()
  })

  it('reads a page as changed when a copy variant is added after the handoff', () => {
    commitFiles(repoDir, { [VARIANT_FILE]: 'Short copy\n' })

    expect(startPageHandoff().changed).toBe(true)
  })

  it('reads a page as changed when a copy variant handed over is edited', () => {
    handOverWithVariant()
    fs.writeFileSync(path.join(repoDir, VARIANT_FILE), 'Edited short copy\n')

    expect(startPageHandoff().changed).toBe(true)
  })

  it('reads a page as changed when a copy variant is removed after the handoff', () => {
    handOverWithVariant()
    fs.rmSync(path.join(repoDir, VARIANT_FILE))

    expect(startPageHandoff().changed).toBe(true)
  })

  it('reads a page as unchanged when an uncommitted edit is put back', () => {
    fs.writeFileSync(path.join(repoDir, PAGE_FILE), 'Uncommitted copy\n')
    const whileEdited = startPageHandoff()
    fs.writeFileSync(path.join(repoDir, PAGE_FILE), 'Handed over copy\n')

    expect({
      whileEdited: whileEdited.changed,
      putBack: startPageHandoff().changed
    }).toEqual({ whileEdited: true, putBack: false })
  })

  it('reads a page as unchanged when it is edited beside an uncommitted handoff', () => {
    commitFiles(repoDir, {
      [JOURNEY_FILE]: 'id: renew\npages:\n  - id: start\n'
    })
    fs.writeFileSync(
      path.join(repoDir, JOURNEY_FILE),
      'id: renew\npages:\n  - id: start\n    handoff: 2026-02-02\n'
    )
    fs.writeFileSync(path.join(repoDir, PAGE_FILE), 'Edited alongside\n')

    expect(startPageHandoff().changed).toBe(false)
  })

  describe.each([
    ['views', 'app/views/dated/page.html'],
    ['hooks', 'app/lib/dated/hooks.js']
  ])('a journey whose %s folder holds the newest commit', (folder, file) => {
    it('is dated from that commit, not from its older content', () => {
      commitDatedJourney()
      commitFiles(repoDir, { [file]: folder }, folder)

      expect(
        history.journeyUpdatedOn('dated', {
          exec: execFileSync,
          manifest: null
        })
      ).toBe(new Date().toISOString().slice(0, 10))
    })
  })

  it('dates a journey from its content when that holds the newest commit', () => {
    commitDatedJourney({
      'app/views/dated/page.html': 'view',
      'content/dated/journey.yaml': 'id: dated\npages: []\n'
    })

    expect(
      history.journeyUpdatedOn('dated', { exec: execFileSync, manifest: null })
    ).toBe('2020-03-04')
  })

  it('gives no date to a journey no commit touches', () => {
    expect(
      history.journeyUpdatedOn('untouched', {
        exec: execFileSync,
        manifest: null
      })
    ).toBeNull()
  })

  describe('a journey with work not yet committed', () => {
    const OLDER = new Date('2021-05-06T12:00:00Z')
    const NEWER = new Date('2022-07-08T12:00:00Z')

    function writeFile(file, text, modifiedAt) {
      const target = path.join(repoDir, file)
      fs.mkdirSync(path.dirname(target), { recursive: true })
      fs.writeFileSync(target, text)
      fs.utimesSync(target, modifiedAt, modifiedAt)
    }

    function datedUpdatedOn() {
      return history.journeyUpdatedOn('dated', {
        exec: execFileSync,
        manifest: null
      })
    }

    it('is dated from its newest file on disk when no commit touches it', () => {
      writeFile('content/dated/journey.yaml', 'id: dated\npages: []\n', OLDER)
      writeFile('app/views/dated/page.html', 'view', NEWER)

      expect(datedUpdatedOn()).toBe('2022-07-08')
    })

    it('is dated from its uncommitted edit when that is newer than its commit', () => {
      commitDatedJourney()
      writeFile('app/lib/dated/hooks.js', 'hooks', NEWER)

      expect(datedUpdatedOn()).toBe('2022-07-08')
    })

    it('keeps its commit date once everything is committed', () => {
      commitDatedJourney()
      fs.utimesSync(
        path.join(repoDir, 'content/dated/journey.yaml'),
        NEWER,
        NEWER
      )

      expect(datedUpdatedOn()).toBe('2020-03-04')
    })

    it('is dated from its uncommitted edit ahead of the manifest', () => {
      commitFiles(
        repoDir,
        { 'content/dated/journey.yaml': 'id: dated\npages: []\n' },
        'content'
      )
      writeFile('content/dated/journey.yaml', 'id: dated\n', NEWER)

      expect(
        history.journeyUpdatedOn('dated', {
          exec: execFileSync,
          manifest: { journeys: { dated: { updatedOn: '2026-12-01' } } }
        })
      ).toBe('2022-07-08')
    })
  })

  it('answers a journey date from the manifest when there is no git', () => {
    expect(
      history.journeyUpdatedOn('renew', {
        manifest: { journeys: { renew: { updatedOn: '2026-12-01' } } }
      })
    ).toBe('2026-12-01')
  })

  it('reads a page as changed while its copy has uncommitted edits', () => {
    fs.writeFileSync(path.join(repoDir, PAGE_FILE), 'Uncommitted copy\n')

    expect(startPageHandoff()).toMatchObject({
      changed: true,
      uncommitted: true
    })
  })
})
