import fs from 'node:fs'
import path from 'node:path'
import { describe, it, expect, afterEach, vi } from 'vitest'
import {
  readContentJourney,
  hasContentJourney,
  GitHistoryUnreadableError
} from './content-journey-read'

const {
  contentJourneyRepo,
  changeAndCommit,
  changeWithoutCommitting
} = require('../../../test-support/content-journey-repo')
const { shallowClone } = require('../../../test-support/git-repo')
const {
  removeTempDir,
  makeTempDir
} = require('../../../test-support/content-folder')

const radiosEdit = `---
type: radios
options:
  - label: Animals
    value: animals
errors:
  required: Select what you are importing
---

# What is being imported?
`

const repos = []

const thrownBy = (action) => {
  try {
    action()
  } catch (error) {
    return error
  }
  return undefined
}

const repoWith = (options) => {
  const repo = contentJourneyRepo(options)
  repos.push(repo.repoRoot)
  return repo
}

const pageOf = (journey, pageId) =>
  journey.pages.find(({ id }) => id === pageId)

afterEach(() => {
  vi.restoreAllMocks()
  repos.splice(0).forEach(removeTempDir)
})

describe('#readContentJourney pages', () => {
  it('reads each page in journey order with its heading, options, hint and button', () => {
    const { repoRoot, journeyId } = repoWith()

    const journey = readContentJourney({ journeyId, repoRoot })

    expect(journey.pages.map(({ id }) => id)).toEqual([
      'start',
      'consignment-kind',
      'hub',
      'summary'
    ])
    expect(pageOf(journey, 'consignment-kind')).toMatchObject({
      type: 'radios',
      pageFile: 'content/old-journey/pages/consignment-kind.md',
      entry: { id: 'consignment-kind', field: 'consignmentKind', next: 'hub' },
      heading: 'What are you importing?',
      controls: [{ name: 'consignmentKind', kind: 'radios' }],
      options: [
        { value: 'animals', label: 'Animals' },
        { value: 'plants', label: 'Plants' }
      ],
      hint: 'Choose one',
      button: 'Continue'
    })
  })

  it('reads the control names of a custom page from its template under the views folder', () => {
    const { repoRoot, journeyId } = repoWith()

    const hub = pageOf(readContentJourney({ journeyId, repoRoot }), 'hub')

    expect(hub.controls).toEqual([
      { name: 'contactName', kind: null },
      { name: 'contactEmail', kind: null }
    ])
    expect(hub.template).toBe('app/views/old-journey/hub.html')
  })
})

describe('#readContentJourney changed since the port', () => {
  it('reads a page file committed once and untouched as unchanged', () => {
    const { repoRoot, journeyId } = repoWith()

    const journey = readContentJourney({ journeyId, repoRoot })

    expect(
      journey.pages.map(({ changedSincePort }) => changedSincePort)
    ).toEqual([false, false, false, false])
  })

  it('reads a page file with a later commit as changed and leaves the others unchanged', () => {
    const { repoRoot, journeyId } = repoWith()
    changeAndCommit(repoRoot, 'consignment-kind', radiosEdit)

    const journey = readContentJourney({ journeyId, repoRoot })

    expect(
      journey.pages.map(({ id, changedSincePort }) => [id, changedSincePort])
    ).toEqual([
      ['start', false],
      ['consignment-kind', true],
      ['hub', false],
      ['summary', false]
    ])
  })

  it('reads a page file changed but not committed as changed', () => {
    const { repoRoot, journeyId } = repoWith()
    changeWithoutCommitting(
      repoRoot,
      'start',
      '---\ntype: start\n---\n\n# New\n'
    )

    const journey = readContentJourney({ journeyId, repoRoot })

    expect(pageOf(journey, 'start').changedSincePort).toBe(true)
  })

  it('reads a page file that was never committed as changed and warns once for it', () => {
    const warnings = []
    vi.spyOn(console, 'warn').mockImplementation((message) =>
      warnings.push(message)
    )
    const { repoRoot, journeyId } = repoWith({ isContentCommitted: false })

    const journey = readContentJourney({ journeyId, repoRoot })

    expect(
      journey.pages.every(({ changedSincePort }) => changedSincePort)
    ).toBe(true)
    expect(
      warnings.filter((message) =>
        message.includes(
          'Content journey old-journey: no commit added content/old-journey/pages/start.md, so the page is kept as changed'
        )
      )
    ).toHaveLength(1)
  })
})

describe('#readContentJourney git history', () => {
  it('refuses a copy with no git checkout, carrying the git error as the cause', () => {
    const { repoRoot, journeyId } = repoWith()
    const copy = makeTempDir('no-git')
    repos.push(copy)
    fs.cpSync(path.join(repoRoot, 'content'), path.join(copy, 'content'), {
      recursive: true
    })

    const error = thrownBy(() =>
      readContentJourney({ journeyId, repoRoot: copy })
    )

    expect(error).toBeInstanceOf(GitHistoryUnreadableError)
    expect(error.cause.message).toContain('not a git repository')
  })

  it('refuses a shallow checkout and says it needs full history', () => {
    const { repoRoot, journeyId } = repoWith()
    changeAndCommit(repoRoot, 'consignment-kind', radiosEdit)
    const shallow = shallowClone(repoRoot)
    repos.push(shallow)

    const error = thrownBy(() =>
      readContentJourney({ journeyId, repoRoot: shallow })
    )

    expect(error).toBeInstanceOf(GitHistoryUnreadableError)
    expect(error.message).toContain('git fetch --unshallow')
  })

  it('lets a custom page whose template cannot be read propagate instead of reporting unreadable history', () => {
    const { repoRoot, journeyId } = repoWith()
    const template = path.join(repoRoot, 'app', 'views', journeyId, 'hub.html')
    fs.rmSync(template)
    fs.mkdirSync(template)

    const error = thrownBy(() => readContentJourney({ journeyId, repoRoot }))

    expect(error).toBeInstanceOf(Error)
    expect(error).not.toBeInstanceOf(GitHistoryUnreadableError)
  })
})

describe('#readContentJourney research round and own files', () => {
  it('reads a journey that marks a round open as open', () => {
    const { repoRoot, journeyId } = repoWith({
      roundKey: 'researchRound: open'
    })

    expect(readContentJourney({ journeyId, repoRoot }).researchRoundOpen).toBe(
      true
    )
  })

  it('reads a journey without the key as not open', () => {
    const { repoRoot, journeyId } = repoWith()

    expect(readContentJourney({ journeyId, repoRoot }).researchRoundOpen).toBe(
      false
    )
  })

  it('lists the hooks, the views and the journey keys that do not carry', () => {
    const { repoRoot, journeyId } = repoWith()

    const journey = readContentJourney({ journeyId, repoRoot })

    expect(journey.ownFiles).toEqual({
      hooks: ['app/lib/old-journey/hooks.js'],
      views: [
        'app/views/old-journey/hub.html',
        'app/views/old-journey/plain.html'
      ]
    })
    expect(journey.keysThatDoNotCarry).toEqual(['session'])
  })
})

describe('#hasContentJourney', () => {
  it('finds a journey with a journey.yaml and refuses an id that climbs out of content', () => {
    const { repoRoot, journeyId } = repoWith()

    expect([
      hasContentJourney({ repoRoot, journeyId }),
      hasContentJourney({ repoRoot, journeyId: 'missing' }),
      hasContentJourney({ repoRoot, journeyId: '..' })
    ]).toEqual([true, false, false])
  })
})
