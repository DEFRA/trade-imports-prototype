import { spawnSync } from 'node:child_process'
import fs from 'node:fs'
import path from 'node:path'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { commitFiles, git, initRepo } from '../test-support/git-repo'
import { removeTempDir } from '../test-support/content-folder'
import {
  classifyChange,
  engineOwner,
  faultFor,
  journeyChange,
  sharedContentChanges,
  summarise
} from './ci-check'

const CODEOWNERS = '# Engine paths\napp/lib/journey-engine/ @SamFarrington\n'
const PROJECT_ROOT = path.join(__dirname, '..')
const JOURNEY_FILE = 'content/apply/journey.yaml'

const BASE_JOURNEY = `id: apply
name: Apply for a licence
text:
  errorSummaryTitle: There is a problem
  statusLabels:
    draft: Draft
  addressTypeOptions:
    - text: Consignor
      value: consignor
pages:
  - id: start
    handoff: 2026-10-23
    next: how-many
  - id: how-many
    sessionKey: ballCount
    template: custom
    next: confirmation
    research:
      - text: View the email
        href: confirmation-email
  - id: confirmation
`

function journeyWith(...replacements) {
  return replacements.reduce(
    (text, [from, to]) => text.replace(from, to),
    BASE_JOURNEY
  )
}

function classifyJourneyEdit(after, before = BASE_JOURNEY) {
  return classifyChange([JOURNEY_FILE], {
    readJourneyVersions: () => ({ before, after })
  })
}

describe('ci check', () => {
  describe('which check a change runs', () => {
    it('runs the content check for markdown under content/ alone', () => {
      expect(
        classifyChange([
          'content/apply/pages/start.md',
          'content/shared/one-login/one-login-email.md'
        ]).change
      ).toBe('content')
    })

    it('runs the full check when a journey.yaml changes and there is no base commit to compare it with', () => {
      expect(
        classifyChange(['content/apply/pages/start.md', JOURNEY_FILE])
      ).toEqual({
        change: 'full',
        journeyReasons: [
          `${JOURNEY_FILE}: full, no base commit to compare it with`
        ]
      })
    })

    it('runs the full check for a path outside content/', () => {
      expect(
        classifyChange(['content/apply/pages/start.md', 'app/routes.js']).change
      ).toBe('full')
    })

    it('runs the full check for a YAML file under content/ that is not a journey.yaml', () => {
      expect(
        classifyChange(['content/heroku-pages/versions.yaml'], {
          readJourneyVersions: () => ({ before: 'a: 1', after: 'a: 1' })
        }).change
      ).toBe('full')
    })

    it('runs the full check when nothing changed', () => {
      expect(classifyChange([]).change).toBe('full')
    })
  })

  describe('which check a journey.yaml change runs', () => {
    it('runs the content check when only the top-level text: block changes', () => {
      expect(
        classifyJourneyEdit(
          journeyWith(['There is a problem', 'Something is wrong'])
        )
      ).toEqual({
        change: 'content',
        journeyReasons: [
          `${JOURNEY_FILE}: content, only text: and handoff: changed`
        ]
      })
    })

    it('runs the content check when only a text: line inside a page changes', () => {
      expect(
        classifyJourneyEdit(
          journeyWith(['View the email', 'View the confirmation email'])
        ).change
      ).toBe('content')
    })

    it('runs the content check when a key is added to a text: block', () => {
      expect(
        classifyJourneyEdit(
          journeyWith([
            '    draft: Draft\n',
            '    draft: Draft\n    amend: Amend\n'
          ])
        ).change
      ).toBe('content')
    })

    it('runs the content check when an option label inside a text: block changes', () => {
      expect(
        classifyJourneyEdit(journeyWith(['text: Consignor', 'text: Sender']))
          .change
      ).toBe('content')
    })

    it.each([
      [
        'a value: inside a text: block changes',
        ['value: consignor', 'value: exporter'],
        'text.addressTypeOptions.0.value changed, a value: is data the engine matches, not copy'
      ],
      [
        'an option with a value: is added to a text: block',
        [
          '      value: consignor\n',
          '      value: consignor\n    - text: Importer\n      value: importer\n'
        ],
        'text.addressTypeOptions.1 changed, a value: is data the engine matches, not copy'
      ],
      [
        'a key is removed from a text: block',
        ['    draft: Draft\n', ''],
        'text.statusLabels removed, a template may read it'
      ],
      [
        'a key in a text: map is renamed',
        ['draft: Draft', 'drafted: Draft'],
        'text.statusLabels.draft removed, a template may read it'
      ]
    ])(
      'runs the full check when %s, naming the key',
      (_, replacement, reason) => {
        expect(classifyJourneyEdit(journeyWith(replacement))).toEqual({
          change: 'full',
          journeyReasons: [`${JOURNEY_FILE}: full, ${reason}`]
        })
      }
    )

    it('runs the content check when only a handoff: date changes', () => {
      expect(
        classifyJourneyEdit(journeyWith(['2026-10-23', '2026-12-01'])).change
      ).toBe('content')
    })

    it('runs the content check when a page gains a handoff: date', () => {
      expect(
        classifyJourneyEdit(
          journeyWith([
            '  - id: confirmation\n',
            '  - id: confirmation\n    handoff: 2026-12-01\n'
          ])
        ).change
      ).toBe('content')
    })

    it('runs the content check when only comments change', () => {
      expect(
        classifyJourneyEdit(`# The apply journey\n${BASE_JOURNEY}`).change
      ).toBe('content')
    })

    it('runs the full check when copy and flow change together, naming the flow key', () => {
      expect(
        classifyJourneyEdit(
          journeyWith(
            ['There is a problem', 'Something is wrong'],
            ['next: confirmation', 'next: start']
          )
        )
      ).toEqual({
        change: 'full',
        journeyReasons: [
          `${JOURNEY_FILE}: full, pages.1.next changed, outside text: and handoff:`
        ]
      })
    })

    it('runs the full check when a next: changes', () => {
      expect(
        journeyChange(
          BASE_JOURNEY,
          journeyWith(['next: confirmation', 'next: start'])
        )
      ).toEqual({
        change: 'full',
        reason: 'pages.1.next changed, outside text: and handoff:'
      })
    })

    it.each([
      [
        'sessionKey',
        ['sessionKey: ballCount', 'sessionKey: balls'],
        'pages.1.sessionKey'
      ],
      [
        'template',
        ['template: custom', 'template: question'],
        'pages.1.template'
      ],
      [
        'top-level name',
        ['name: Apply for a licence', 'name: Apply now'],
        'name'
      ]
    ])('runs the full check when the %s changes', (_, replacement, keyPath) => {
      expect(journeyChange(BASE_JOURNEY, journeyWith(replacement))).toEqual({
        change: 'full',
        reason: `${keyPath} changed, outside text: and handoff:`
      })
    })

    it('runs the full check when a page is added', () => {
      expect(
        journeyChange(
          BASE_JOURNEY,
          `${BASE_JOURNEY}  - id: confirmation-email\n`
        )
      ).toEqual({
        change: 'full',
        reason: 'pages.3 changed, outside text: and handoff:'
      })
    })

    it('runs the full check when the page order changes', () => {
      const reordered = journeyWith(
        ['  - id: confirmation\n', ''],
        ['pages:\n', 'pages:\n  - id: confirmation\n']
      )

      expect(journeyChange(BASE_JOURNEY, reordered).change).toBe('full')
    })

    it('runs the full check when the new journey.yaml does not parse', () => {
      const { change, reason } = journeyChange(
        BASE_JOURNEY,
        journeyWith(['pages:\n', 'pages: [\n'])
      )

      expect(change).toBe('full')
      expect(reason).toMatch(/^it does not parse: /)
    })

    it('runs the full check when the base journey.yaml does not parse', () => {
      expect(journeyChange('id: [', BASE_JOURNEY).change).toBe('full')
    })

    it.each([
      ['added', undefined, BASE_JOURNEY],
      ['deleted', BASE_JOURNEY, undefined]
    ])('runs the full check when a journey.yaml is %s', (_, before, after) => {
      expect(journeyChange(before, after)).toEqual({
        change: 'full',
        reason: 'the file is added or deleted'
      })
    })

    it('runs the full check when one journey.yaml is copy only and another changes its flow', () => {
      const versions = {
        'content/apply/journey.yaml': {
          before: BASE_JOURNEY,
          after: journeyWith(['There is a problem', 'Something is wrong'])
        },
        'content/renew/journey.yaml': {
          before: BASE_JOURNEY,
          after: journeyWith(['next: how-many', 'next: confirmation'])
        }
      }

      expect(
        classifyChange(Object.keys(versions), {
          readJourneyVersions: (file) => versions[file]
        }).change
      ).toBe('full')
    })
  })

  describe('the classify command on a real git diff', () => {
    let repoDir
    let baseCommit

    function projectFile(file) {
      return fs.readFileSync(path.join(PROJECT_ROOT, file), 'utf8')
    }

    function classifyAgainstBase(changedPaths) {
      fs.writeFileSync(path.join(repoDir, 'changed.txt'), changedPaths)
      return spawnSync(
        'node',
        ['scripts/ci-check.js', 'classify', 'changed.txt', baseCommit],
        { cwd: repoDir, encoding: 'utf8' }
      )
    }

    function commitJourneyEdit(from, to) {
      const realJourney = projectFile(
        'content/apply-juggling-licence/journey.yaml'
      )
      commitFiles(
        repoDir,
        {
          'content/apply-juggling-licence/journey.yaml': realJourney.replace(
            from,
            to
          )
        },
        'edit the journey'
      )
      return git(repoDir, ['diff', '--name-only', baseCommit, 'HEAD'])
    }

    beforeEach(() => {
      repoDir = initRepo()
      baseCommit = commitFiles(
        repoDir,
        {
          '.gitignore': 'node_modules\n',
          'content/apply-juggling-licence/journey.yaml': projectFile(
            'content/apply-juggling-licence/journey.yaml'
          ),
          'scripts/ci-check.js': projectFile('scripts/ci-check.js'),
          'app/lib/journey-engine/yaml.js': projectFile(
            'app/lib/journey-engine/yaml.js'
          )
        },
        'base'
      )
      fs.symlinkSync(
        path.join(PROJECT_ROOT, 'node_modules'),
        path.join(repoDir, 'node_modules')
      )
    })

    afterEach(() => {
      removeTempDir(repoDir)
    })

    it('counts a copy-only edit of a real journey.yaml as a content change', () => {
      const changedPaths = commitJourneyEdit(
        'text: View the confirmation email',
        'text: Open the confirmation email'
      )

      const result = classifyAgainstBase(changedPaths)

      expect(changedPaths).toBe('content/apply-juggling-licence/journey.yaml')
      expect(result.stdout).toBe('change=content\n')
      expect(result.stderr).toBe(
        'content/apply-juggling-licence/journey.yaml: content, only text: and handoff: changed\n'
      )
    })

    it('counts a next: edit of a real journey.yaml as a full change', () => {
      const changedPaths = commitJourneyEdit(
        'next: check-your-answers',
        'next: confirmation'
      )

      const result = classifyAgainstBase(changedPaths)

      expect(changedPaths).toBe('content/apply-juggling-licence/journey.yaml')
      expect(result.stdout).toBe('change=full\n')
      expect(result.stderr).toMatch(/: full, pages\.\d+\.next changed/)
    })
  })

  describe('whose fault a failure is', () => {
    it.each(['loader', 'content-format'])(
      'blames the content when %s fails on a content change',
      (step) => {
        expect(faultFor({ change: 'content', step })).toBe('content')
      }
    )

    it('blames the engine when a spec fails on a content change', () => {
      expect(faultFor({ change: 'content', step: 'smoke' })).toBe('engine')
    })

    it('blames the engine for any failure on a full change', () => {
      expect(faultFor({ change: 'full', step: 'loader' })).toBe('engine')
    })
  })

  describe('the step summary', () => {
    it('names the engine owner on an engine fault', () => {
      const summary = summarise({
        change: 'content',
        outcomes: { 'content-format': 'success', smoke: 'failure' },
        changedPaths: ['content/apply/pages/start.md'],
        codeownersText: CODEOWNERS
      })

      expect(summary).toContain('an engine fault')
      expect(summary).toContain('@SamFarrington')
    })

    it('tells the designer a content fault is theirs to fix', () => {
      const summary = summarise({
        change: 'content',
        outcomes: { 'content-format': 'failure' },
        changedPaths: ['content/apply/pages/start.md'],
        codeownersText: CODEOWNERS
      })

      expect(summary).toContain('a content fault')
      expect(summary).not.toContain('@SamFarrington')
    })

    it('tells the designer a refused journey on a content change is theirs to fix', () => {
      const summary = summarise({
        change: 'content',
        outcomes: { 'content-format': 'success', loader: 'failure' },
        changedPaths: ['content/apply/pages/start.md'],
        codeownersText: CODEOWNERS
      })

      expect(summary).toContain('The loader check failed: a content fault')
      expect(summary).not.toContain('@SamFarrington')
    })

    it('lists every change under content/shared/', () => {
      const summary = summarise({
        change: 'content',
        outcomes: {},
        changedPaths: [
          'content/apply/pages/start.md',
          'content/shared/one-login/one-login-email.md'
        ],
        codeownersText: CODEOWNERS
      })

      expect(summary).toContain('- content/shared/one-login/one-login-email.md')
      expect(summary).not.toContain('- content/apply/pages/start.md')
    })
  })

  it('reads the engine owner from the first rule of CODEOWNERS', () => {
    expect(engineOwner(CODEOWNERS)).toBe('@SamFarrington')
  })

  it('lists only paths under content/shared/', () => {
    expect(
      sharedContentChanges(['content/shared/a.md', 'content/apply/b.md'])
    ).toEqual(['content/shared/a.md'])
  })
})
