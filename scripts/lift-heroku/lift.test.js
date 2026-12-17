import fs from 'node:fs'
import path from 'node:path'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { commitFiles, git } from '../../test-support/git-repo'
import { initHerokuRepo, HEROKU_FILES } from '../../test-support/heroku-repo'
import { makeTempDir, removeTempDir } from '../../test-support/content-folder'
import { liftHeroku, parseArguments } from './lift'
import { SOURCE_MAP, destinationsOf } from './source-map'
import { transformText } from './transforms'

const { DATA_MAP } = require('./data-map')

const SOURCE = { repository: 'unused', branch: 'main' }

const withDataMapEntry = (entry, action) => {
  DATA_MAP.push(entry)
  try {
    return action()
  } finally {
    DATA_MAP.splice(DATA_MAP.indexOf(entry), 1)
  }
}

const destinationUnder = (from) =>
  SOURCE_MAP.find((row) => row.from === from).to

describe('lift:heroku', () => {
  let herokuDir
  let head
  let repoRoot

  const read = (file) => fs.readFileSync(path.join(repoRoot, file), 'utf8')
  const exists = (file) => fs.existsSync(path.join(repoRoot, file))
  const recordOnDisk = () => JSON.parse(read('heroku.json'))
  const lift = (options = {}) =>
    liftHeroku({
      repoRoot,
      herokuDir,
      source: SOURCE,
      previous: exists('heroku.json') ? recordOnDisk() : null,
      latest: 'the-latest-version',
      ...options
    })

  beforeEach(() => {
    ;({ repoDir: herokuDir, head } = initHerokuRepo())
    repoRoot = makeTempDir('ours')
  })

  afterEach(() => {
    removeTempDir(herokuDir)
    removeTempDir(repoRoot)
  })

  it('writes each source-map row at its destination', () => {
    lift()

    expect(exists('app/routes/heroku.js')).toBe(true)
    expect(exists('app/lib/heroku/lifted/version-mount.js')).toBe(true)
    expect(
      exists('app/lib/heroku/lifted/design-release-1-built-version.js')
    ).toBe(true)
    expect(exists('app/lib/heroku/lifted/data/countries.js')).toBe(true)
    expect(exists('app/lib/heroku/lifted/utils/lookup.js')).toBe(true)
    expect(exists('app/views/heroku/page.html')).toBe(true)
    expect(exists('app/views/heroku/partials/note.html')).toBe(true)
    expect(exists('app/assets/javascripts/heroku/application.js')).toBe(true)
    expect(exists('app/assets/javascripts/heroku/search.js')).toBe(true)
    expect(exists('app/assets/sass/heroku.scss')).toBe(true)
    expect(exists('app/assets/images/dashboard/icon.svg')).toBe(true)
    expect(exists('app/assets/data/common-names-live.json')).toBe(true)
  })

  it('leaves every path the map does not lift, and lists each in the record with why', () => {
    lift()

    for (const left of [
      '.claude/launch.json',
      '.github/workflows/journey-demo.yml',
      '.gitattributes',
      '.gitignore',
      'LICENCE.txt',
      'journey-demo/readme.md',
      'scripts/build.js',
      'dash_testing.png',
      'package.json',
      'package-lock.json',
      'app/config.json',
      'app/filters.js',
      'app/views/intro/routes.js',
      'app/lib/heroku/lifted/data/session-data-defaults.js',
      'app/lib/heroku/lifted/data/generated/postcode-addresses/AB1.json'
    ]) {
      expect(exists(left)).toBe(false)
    }
    const listed = recordOnDisk().notLifted
    for (const leftPath of [
      '.claude/',
      '.github/',
      '.gitattributes',
      '.gitignore',
      'LICENCE.txt',
      'journey-demo/',
      'scripts/',
      'dash_testing.png',
      'package.json',
      'package-lock.json'
    ]) {
      expect(listed.find((entry) => entry.path === leftPath).reason).toMatch(
        /\w/
      )
    }
  })

  it('refuses a top-level Heroku path that is neither lifted nor listed', () => {
    commitFiles(herokuDir, { 'surprise/file.txt': 'new' })

    expect(() => lift()).toThrow(/surprise/)
  })

  it('points the routes file at the adapter and the lifted folders, exports the mount and names the wildcards', () => {
    lift()

    const routes = read('app/routes/heroku.js')
    expect(routes).toContain(
      "const govukPrototypeKit = require('../lib/heroku')"
    )
    expect(routes).toContain("require('../lib/heroku/lifted/data/countries')")
    expect(routes).toContain("require('../lib/heroku/lifted/utils/lookup')")
    expect(routes).toContain(
      "require('../lib/heroku/lifted/design-release-1-built-version')"
    )
    expect(routes).toContain("router.get('/{*splat}'")
    expect(routes).toContain("router.post('/{*splat}'")
    expect(routes).not.toContain("'*'")
    expect(routes).toContain(
      'module.exports = Object.assign(govukPrototypeKit.mount, {'
    )
    expect(routes).toContain('  ENTRY_TYPES,')
    expect(routes).toContain('  paginateEntryServiceUpdates\n})')
  })

  it('stops, naming the transform, when a value the journeys read is missing from the routes file', () => {
    commitFiles(
      herokuDir,
      {
        'app/routes.js': HEROKU_FILES['app/routes.js'].replace(
          'ENTRY_TYPES',
          'OTHER'
        )
      },
      'drop a value'
    )

    expect(() => lift()).toThrow(/export-mount.*ENTRY_TYPES/s)
  })

  it('points the version mount at the Heroku views folder', () => {
    lift()

    expect(read('app/lib/heroku/lifted/version-mount.js')).toContain(
      "path.join(__dirname, '..', '..', '..', 'views', 'heroku')"
    )
  })

  it('puts the version root back before the session is saved', () => {
    lift()

    const mount = read('app/lib/heroku/lifted/version-mount.js')
    expect(mount).toContain('saveWithVersionSessionRoot')
    expect(mount.indexOf('restoreVersionSessionRoot(req)')).toBeLessThan(
      mount.indexOf('const originalEnd = res.end')
    )
  })

  it('refers to Heroku views through the Heroku folder and leaves Kit templates alone', () => {
    lift()

    const page = read('app/views/heroku/page.html')
    expect(page).toContain('{% extends "heroku/layouts/main.html" %}')
    expect(page).toContain('{% include "heroku/partials/note.html" %}')
    const layout = read('app/views/heroku/layouts/main.html')
    expect(layout).toContain(
      '{% extends "govuk-prototype-kit/layouts/govuk-branded.njk" %}'
    )
    expect(layout).toContain(
      '{% from "govuk/components/button/macro.njk" import govukButton %}'
    )
  })

  it('adds Heroku stylesheet and script to the layouts that extend the Kit layout', () => {
    lift()

    for (const layout of [
      'app/views/heroku/layouts/main.html',
      'app/views/heroku/intro/_base.html'
    ]) {
      expect(read(layout)).toContain('/public/stylesheets/heroku.css')
      expect(read(layout)).toContain(
        '/public/javascripts/heroku/application.js'
      )
    }
  })

  it('serves accessible-autocomplete from the prototype instead of a CDN', () => {
    lift()

    const base = read('app/views/heroku/intro/_base.html')
    expect(base).toContain('/vendor/accessible-autocomplete.min.css')
    expect(base).not.toContain('jsdelivr')
  })

  it("wraps Heroku's Sass in the GOV.UK Frontend base", () => {
    lift()

    expect(read('app/assets/sass/heroku.scss')).toBe(
      '@import "node_modules/govuk-frontend/dist/govuk/base";\n.step { color: red; }\n'
    )
  })

  it('drops each experiment comment block from the Sass and keeps the rule below it', () => {
    const text = [
      '.before { margin: 0; }',
      '',
      '// Experimental "address types added as you use them": filter by type',
      '// on the address pages',
      '.filter { display: flex; }',
      '',
      '// An ordinary comment',
      '// Experimental "address types added as you use them": the heading',
      '.heading { font-size: 18px; }',
      ''
    ].join('\n')

    expect(
      transformText({ text, kind: 'sass', from: 'app/assets/sass/x.scss' })
    ).toBe(
      [
        '@import "node_modules/govuk-frontend/dist/govuk/base";',
        '.before { margin: 0; }',
        '',
        '.filter { display: flex; }',
        '',
        '// An ordinary comment',
        '.heading { font-size: 18px; }',
        ''
      ].join('\n')
    )
  })

  it('stops, naming the transform and the file, when the Sass holds no experiment comment', () => {
    expect(() =>
      transformText({
        text: '.step { color: red; }\n',
        kind: 'sass',
        from: 'app/assets/sass/x.scss'
      })
    ).toThrow(
      'Transform drop-experiment-comments found no "address types added as you use them" comment in app/assets/sass/x.scss'
    )
  })

  it('stops, naming the transform and the file, when an anchor is missing', () => {
    commitFiles(herokuDir, { 'app/routes.js': 'const router = {}\n' })

    expect(() => lift()).toThrow(
      /Transform adapter-require found no require\('govuk-prototype-kit'\) in app\/routes\.js/
    )
  })

  describe('the lifted data modules', () => {
    const dataModule = (name) => read(`app/lib/heroku/lifted/data/${name}.js`)

    beforeEach(() => lift())

    it('exports the real transporters', () => {
      expect(dataModule('transporters')).toContain(
        'module.exports = realData.transporters()'
      )
    })

    it('exports the real parties as the consignment addresses', () => {
      expect(dataModule('consignment-addresses')).toContain(
        'module.exports = realData.parties()'
      )
    })

    it('exports the real ports of entry as the airports', () => {
      expect(dataModule('uk-airports')).toContain(
        'module.exports = realData.portsOfEntry()'
      )
    })

    it('builds the country options from the real origin countries and exports only the member states beside them', () => {
      const countries = dataModule('countries')

      expect(countries).toContain(
        'const options = realData.originCountryOptions()'
      )
      expect(
        countries.endsWith(
          'module.exports = options\nmodule.exports.memberStates = memberStates\n'
        )
      ).toBe(true)
    })

    it('merges the real live animal commodities into the Heroku rows', () => {
      expect(dataModule('commodities')).toContain(
        'realData.liveAnimalCommodities({\n  rows: herokuCommodities,\n  shapeAddedRow: withCuratedFields\n})'
      )
    })

    it('merges the real germinal commodities into the Heroku rows', () => {
      expect(dataModule('commodities-germinal-products')).toContain(
        'shapeAddedRow: germinalCommodity'
      )
    })

    it('builds the address book from the real parties and the branch address templates only', () => {
      const addressBook = dataModule('address-book')

      expect(addressBook).toContain(
        "const branchAddressTemplates = herokuTemplates.filter((template) => template.type === 'branch-address')"
      )
      expect(addressBook).toContain(
        'const baseAddresses = [\n  ...consignmentAddresses,\n  ...branchAddressTemplates\n]'
      )
    })

    it('takes the example notification parties, transporter and port from the real data', () => {
      const snapshots = dataModule('dashboard-notification-snapshots')

      expect(snapshots).toContain(
        "const { partyWithRole, firstApprovedTransporter, firstAirportName } = require('../../../converted-heroku/real-data')\n\nfunction buildBaseSnapshot"
      )
      expect(snapshots).toContain(
        "const placeOfOrigin = partyWithRole('place-of-origin')"
      )
      expect(snapshots).toContain('portOfEntry: firstAirportName()')
      expect(snapshots).toContain(
        'const transporter = firstApprovedTransporter()'
      )
    })

    it('spells the template species as the real commodity stubs do', () => {
      expect(dataModule('dashboard-templates')).toContain(
        "'horse-equus-cabalus'"
      )
    })
  })

  it('stops, naming the file and the transform, when the data map names a transform data-transforms lacks', () => {
    const entry = {
      subject: 'A data module',
      from: 'app/data/no-such-transform.js',
      source: 'snapshot',
      transform: 'no-such-transform'
    }

    expect(() =>
      withDataMapEntry(entry, () =>
        transformText({
          text: '',
          kind: 'script',
          from: 'app/data/no-such-transform.js'
        })
      )
    ).toThrow(
      'The data map names the transform no-such-transform for app/data/no-such-transform.js, but data-transforms has none by that name'
    )
  })

  it('stops, naming the transform and the file, when a data module lacks an anchor its transform needs', () => {
    commitFiles(
      herokuDir,
      { 'app/data/address-book.js': 'const baseAddresses = []\n' },
      'drop the templates'
    )

    expect(() => lift()).toThrow(
      /Transform real-address-book found no const prototypeTemplates = \[ in app\/data\/address-book\.js/
    )
  })

  it('stops when the data map names a file Heroku does not have', () => {
    git(herokuDir, ['rm', '--quiet', 'app/data/uk-airports.js'])
    git(herokuDir, ['commit', '--quiet', '--message', 'remove'])

    expect(() => lift()).toThrow(/app\/data\/uk-airports\.js/)
  })

  it('records the commit, the versions and the service name and URL', () => {
    lift()

    expect(recordOnDisk()).toMatchObject({
      commit: head,
      serviceName: 'Fixture service',
      serviceUrl: '/index',
      latest: 'the-latest-version',
      versions: [
        {
          basePath: '/design-release-1-built',
          viewFolder: 'design-release-1-built',
          file: 'design-release-1-built-version.js',
          indexName: 'Design release 1'
        }
      ],
      converted: []
    })
  })

  describe('the demo start path of each version', () => {
    const liftAfterRecording = (demoStartPaths) => {
      lift()
      fs.writeFileSync(
        path.join(repoRoot, 'heroku.json'),
        JSON.stringify({ ...recordOnDisk(), demoStartPaths })
      )
      lift()
    }

    it('keeps the recorded start path of a version Heroku still has', () => {
      liftAfterRecording({ 'design-release-1-built': 'start-here' })

      expect(recordOnDisk().demoStartPaths).toEqual({
        'design-release-1-built': 'start-here'
      })
    })

    it('drops the recorded start path of a version Heroku no longer has', () => {
      liftAfterRecording({
        'design-release-1-built': 'start-here',
        'a-removed-version': 'start-there'
      })

      expect(recordOnDisk().demoStartPaths).toEqual({
        'design-release-1-built': 'start-here'
      })
    })
  })

  it('refuses a first lift that names no latest version', () => {
    expect(() => lift({ latest: undefined })).toThrow(
      'A first lift needs --latest naming the version designers work in'
    )
  })

  it('keeps the recorded latest version when lifting again with none named', () => {
    lift()

    lift({ latest: undefined })

    expect(recordOnDisk().latest).toBe('the-latest-version')
  })

  it('writes nothing in a dry run', () => {
    const result = lift({ dryRun: true })

    expect(result.copied).toContain('app/routes/heroku.js')
    expect(exists('app/routes/heroku.js')).toBe(false)
    expect(exists('heroku.json')).toBe(false)
  })

  it('finds nothing to copy when run again with Heroku unmoved', () => {
    lift()

    const again = lift({ dryRun: true })

    expect(again.copied).toEqual([])
    expect(again.removed).toEqual([])
  })

  it.each([
    ['data', 'app/data/x.js', `${destinationUnder('app/data')}/x.js`],
    ['utils', 'app/utils/x.js', `${destinationUnder('app/utils')}/x.js`]
  ])(
    'lists a change Heroku made to a converted %s page at its own source',
    (_kind, source, page) => {
      const recorded = commitFiles(
        herokuDir,
        { [source]: 'module.exports = 1\n' },
        'add'
      )
      lift()
      fs.writeFileSync(
        path.join(repoRoot, 'heroku.json'),
        JSON.stringify({
          ...recordOnDisk(),
          commit: recorded,
          converted: [page]
        })
      )
      commitFiles(herokuDir, { [source]: 'module.exports = 2\n' }, 'change')

      expect(lift().convertedChanges).toEqual([{ page, status: 'changed' }])
    }
  )

  describe('lifting again after Heroku has moved', () => {
    let movedHead

    beforeEach(() => {
      lift()
      const record = recordOnDisk()
      fs.writeFileSync(
        path.join(repoRoot, 'heroku.json'),
        JSON.stringify({
          ...record,
          converted: ['app/views/heroku/page.html']
        })
      )
      fs.writeFileSync(
        path.join(repoRoot, 'app/views/heroku/page.html'),
        'converted by hand\n'
      )
      fs.writeFileSync(
        path.join(repoRoot, 'app/lib/heroku/adapter.js'),
        'ours\n'
      )
      fs.rmSync(path.join(herokuDir, 'app/utils/lookup.js'))
      movedHead = commitFiles(
        herokuDir,
        {
          'app/views/partials/note.html': '<p>changed note</p>\n',
          'app/views/page.html': 'changed in heroku\n'
        },
        'move'
      )
    })

    it('recopies a changed unconverted page and removes a page Heroku deleted', () => {
      const result = lift()

      expect(read('app/views/heroku/partials/note.html')).toBe(
        '<p>changed note</p>\n'
      )
      expect(exists('app/lib/heroku/lifted/utils/lookup.js')).toBe(false)
      expect(result.removed).toContain('app/lib/heroku/lifted/utils/lookup.js')
      expect(recordOnDisk().commit).toBe(movedHead)
    })

    it('never writes a converted page again, and lists the change Heroku made to it', () => {
      const result = lift()

      expect(exists('app/views/heroku/page.html')).toBe(false)
      expect(result.skippedConverted).toEqual(['app/views/heroku/page.html'])
      expect(result.convertedChanges).toEqual([
        { page: 'app/views/heroku/page.html', status: 'changed' }
      ])
    })

    it('removes a converted file left on disk and lists it as removed', () => {
      const result = lift()

      expect(result.removed).toContain('app/views/heroku/page.html')
      expect(exists('app/views/heroku/page.html')).toBe(false)
    })

    it('leaves our own file beside the lifted folder as it is', () => {
      lift()

      expect(read('app/lib/heroku/adapter.js')).toBe('ours\n')
    })
  })
})

describe('lift:heroku arguments', () => {
  it.each([[['--heroku']], [['--heroku', '--dry-run']]])(
    'refuses --heroku with no path in %j',
    (argv) => {
      expect(() => parseArguments(argv)).toThrow(
        '--heroku needs the path to a Heroku clone'
      )
    }
  )

  it('reads the Heroku clone path and the latest version', () => {
    expect(
      parseArguments(['--heroku', '/x', '--latest', 'a-version', '--dry-run'])
    ).toEqual({ dryRun: true, herokuDir: '/x', latest: 'a-version' })
  })
})

describe('the Prettier ignore', () => {
  it('lists every destination of the source map', () => {
    const ignored = fs
      .readFileSync(path.join(__dirname, '../../.prettierignore'), 'utf8')
      .split('\n')

    const isIgnored = (destination) =>
      ignored.some(
        (entry) =>
          entry === destination ||
          (entry.endsWith('/') && `${destination}/`.startsWith(entry))
      )

    expect(destinationsOf().filter((item) => !isIgnored(item))).toEqual([])
  })
})
