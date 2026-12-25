import { afterEach, describe, expect, it } from 'vitest'
const {
  trackTempDirs,
  writeJourneyFiles,
  writeRepoFile
} = require('../../../test-support/content-folder')
const { conventionBreaches } = require('./breaches')

const { tempDir, removeAll } = trackTempDirs()

const CONVERTED = 'converted-heroku'

const breachesOfConvertedJourney = (files) => {
  const repoRoot = tempDir('repo')
  writeJourneyFiles(repoRoot, 'a-journey', { layout: CONVERTED, ...files })
  return conventionBreaches({ repoRoot })
}

afterEach(removeAll)

describe('#conventionBreaches over fixture folders', () => {
  it.each([
    [
      'a hook that requires the lift',
      { hook: "const heroku = require('../../routes/heroku')\n" },
      'app/lib/a-journey/hooks.js',
      'requires the lift'
    ],
    [
      'a hook that requires a module under the lifted folder',
      { hook: "const { x } = require('../heroku/converted-versions')\n" },
      'app/lib/a-journey/hooks.js',
      'requires the lift'
    ],
    [
      'a template that extends a lifted layout',
      { template: '{% extends "heroku/layouts/main.html" %}' },
      'app/views/a-journey/page.html',
      'references a lifted template'
    ],
    [
      'a template that links the lifted stylesheet',
      { template: '<link href="/public/stylesheets/heroku.css">' },
      'app/views/a-journey/page.html',
      'links a lifted asset'
    ],
    [
      'a hook that requires the snapshot list reader',
      {
        hook: "const { newestSnapshotList } = require('../snapshot-journeys/snapshot-data')\n"
      },
      'app/lib/a-journey/hooks.js',
      'reads snapshot data other than through the reader'
    ],
    [
      'a template that uses the snapshot list filter',
      { template: '{% for x in "a" | snapshotList("b") %}{% endfor %}' },
      'app/views/a-journey/page.html',
      'reads snapshot data other than through the reader'
    ],
    [
      'a hook that reads a snapshot journey’s data folder',
      { hook: "fs.readFileSync('app/data/live-animals/transporters.json')\n" },
      'app/lib/a-journey/hooks.js',
      'reads snapshot data other than through the reader'
    ],
    [
      'a test file beside the hook that requires the lift',
      { hookTest: "const heroku = require('../heroku/adapter')\n" },
      'app/lib/a-journey/hooks.test.js',
      'requires the lift'
    ]
  ])('reports %s, naming the file and the breach', (_, files, file, breach) => {
    expect(breachesOfConvertedJourney(files)).toEqual([{ file, breach }])
  })

  it('reports nothing for a converted journey that reads through the shared pieces', () => {
    expect(
      breachesOfConvertedJourney({
        hook: "const realData = require('../converted-heroku/real-data')\n",
        template:
          '<link href="/public/stylesheets/converted-heroku.css">{% include "includes/converted-heroku/notification-status.html" %}'
      })
    ).toEqual([])
  })

  const LIFTED_ADDRESS = '/entry/notifications/amend'

  it.each([
    ['a page link', { links: [LIFTED_ADDRESS] }],
    ['a page’s next rule', { next: [{ goto: LIFTED_ADDRESS }] }],
    ['a page’s back rule', { back: LIFTED_ADDRESS }],
    ['a page’s guard redirect', { guard: { redirect: LIFTED_ADDRESS } }],
    [
      'a header menu link',
      {
        header: { menu: { links: [{ href: LIFTED_ADDRESS, text: 'Menu' }] } }
      }
    ],
    [
      'a header account link',
      { header: { account: [{ href: LIFTED_ADDRESS, text: 'Account' }] } }
    ]
  ])(
    'reports a converted journey file that links an address no content journey serves through %s',
    (_, files) => {
      expect(breachesOfConvertedJourney(files)).toEqual([
        {
          file: 'content/a-journey/journey.yaml',
          breach: 'links an address no content journey serves'
        }
      ])
    }
  )

  it('scans a converted journey file for unserved addresses only, not for the code breaches its text matches', () => {
    expect(
      breachesOfConvertedJourney({
        links: ['/a-journey/start'],
        text: { layoutNote: 'extends "heroku/layouts/main.html"' }
      })
    ).toEqual([])
  })

  it('reports nothing for links to a page id or under a served base path, the default one of a journey with no basePath included', () => {
    const repoRoot = tempDir('repo')
    writeJourneyFiles(repoRoot, 'a-journey', {
      layout: CONVERTED,
      links: [
        'start',
        '/a-journey/start',
        '/elsewhere/start?new=1',
        '/other-journey'
      ]
    })
    writeJourneyFiles(repoRoot, 'other-journey', { layout: 'default' })
    writeJourneyFiles(repoRoot, 'mounted-journey', {
      layout: 'default',
      basePath: '/elsewhere'
    })

    expect(conventionBreaches({ repoRoot })).toEqual([])
  })

  it('does not take a served base path as a prefix of a longer address', () => {
    const repoRoot = tempDir('repo')
    writeJourneyFiles(repoRoot, 'a-journey', {
      layout: CONVERTED,
      links: ['/a-journey-lifted/start']
    })

    expect(conventionBreaches({ repoRoot })).toEqual([
      {
        file: 'content/a-journey/journey.yaml',
        breach: 'links an address no content journey serves'
      }
    ])
  })

  it('does not scan a journey that does not set the converted layout', () => {
    const repoRoot = tempDir('repo')
    writeJourneyFiles(repoRoot, 'other-journey', {
      layout: 'default',
      hook: "const heroku = require('../../routes/heroku')\n"
    })

    expect(conventionBreaches({ repoRoot })).toEqual([])
  })

  it('allows the reader’s own module to read snapshot data and no other shared file', () => {
    const repoRoot = tempDir('repo')
    const readsSnapshots =
      "const { newestSnapshotList } = require('../snapshot-journeys/snapshot-data')\n"
    writeJourneyFiles(repoRoot, 'a-journey', { layout: CONVERTED })
    writeRepoFile(
      repoRoot,
      'app/lib/converted-heroku/real-data.js',
      readsSnapshots
    )
    writeRepoFile(repoRoot, 'app/lib/converted-heroku/other.js', readsSnapshots)

    expect(conventionBreaches({ repoRoot })).toEqual([
      {
        file: 'app/lib/converted-heroku/other.js',
        breach: 'reads snapshot data other than through the reader'
      }
    ])
  })

  it('scans the shared includes and the layout header', () => {
    const repoRoot = tempDir('repo')
    writeJourneyFiles(repoRoot, 'a-journey', { layout: CONVERTED })
    writeRepoFile(
      repoRoot,
      'app/views/includes/converted-heroku/status.html',
      '{% from "heroku/partials/review-summary-row.html" import reviewRow %}'
    )
    writeRepoFile(
      repoRoot,
      'app/views/includes/converted-heroku-header.html',
      '{% extends "heroku/layouts/main.html" %}'
    )

    expect(conventionBreaches({ repoRoot })).toEqual([
      {
        file: 'app/views/includes/converted-heroku/status.html',
        breach: 'references a lifted template'
      },
      {
        file: 'app/views/includes/converted-heroku-header.html',
        breach: 'references a lifted template'
      }
    ])
  })
})

describe('#conventionBreaches over the live tree', () => {
  it('finds no breach in a converted journey, the shared code, the shared includes or their tests', () => {
    expect(conventionBreaches()).toEqual([])
  })
})
