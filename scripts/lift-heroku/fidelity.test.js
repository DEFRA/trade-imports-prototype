import fs from 'node:fs'
import path from 'node:path'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { makeTempDir, removeTempDir } from '../../test-support/content-folder'
import { clashesOf, currentClashes } from './clashes'
import { DATA_MAP, HEROKU } from './data-map'
import {
  writeFidelityTable,
  writeSection,
  rowsOfSection,
  FIDELITY_FILE
} from './fidelity'

const REPO_ROOT = path.join(__dirname, '../..')

describe('#clashesOf', () => {
  it('names the winner for a prototype route, a set base and a content journey', () => {
    expect(
      clashesOf({
        herokuPaths: [
          '/',
          '/live-animals',
          '/apply/start',
          '/apply/other',
          '/own'
        ],
        prototypePaths: ['/'],
        setBases: ['/live-animals'],
        contentPaths: [
          { path: '/apply/start', base: '/apply', answered: true },
          { path: '/apply/other', base: '/apply', answered: false }
        ]
      })
    ).toEqual([
      { path: '/', answeredBy: 'a prototype page', winner: 'the prototype' },
      {
        path: '/live-animals',
        answeredBy: 'the real journey at /live-animals',
        winner: 'the real journey while it runs, otherwise Heroku'
      },
      {
        path: '/apply/start',
        answeredBy: 'the content journey at /apply',
        winner: 'the content journey'
      },
      {
        path: '/apply/other',
        answeredBy: 'the content journey at /apply',
        winner: 'Heroku'
      }
    ])
  })
})

describe('the fidelity table', () => {
  let repoRoot

  beforeEach(() => {
    repoRoot = makeTempDir('ours')
    fs.mkdirSync(path.join(repoRoot, 'docs'))
    fs.writeFileSync(
      path.join(repoRoot, FIDELITY_FILE),
      ['versions', 'not-lifted', 'data', 'clashes', 'converted-changes']
        .map(
          (section) =>
            `<!-- lift:${section}:start -->\n<!-- lift:${section}:end -->`
        )
        .join('\n')
    )
  })

  afterEach(() => {
    removeTempDir(repoRoot)
  })

  it('writes each version, path not lifted, clash and converted-page change, and keeps earlier converted-page rows', () => {
    const record = {
      commit: 'b'.repeat(40),
      latest: 'one',
      versions: [
        { indexName: 'Round one', basePath: '/one', viewFolder: 'one' }
      ],
      notLifted: [{ path: 'scripts/', reason: 'builds' }]
    }
    const write = (page) =>
      writeFidelityTable({
        repoRoot,
        record,
        clashes: [
          { path: '/', answeredBy: 'a prototype page', winner: 'the prototype' }
        ],
        convertedChanges: [{ page, status: 'changed' }],
        from: 'a'.repeat(40)
      })

    write('app/views/heroku/first.html')
    write('app/views/heroku/second.html')

    const text = fs.readFileSync(path.join(repoRoot, FIDELITY_FILE), 'utf8')
    expect(text).toContain(
      '| Round one | `/one` | `app/views/heroku/one/` | latest |'
    )
    expect(text).toContain('| `scripts/` | builds |')
    expect(text).toContain('| `/` | a prototype page | the prototype |')
    expect(text).toContain('| `app/views/heroku/first.html` | changed |')
    expect(text).toContain('| `app/views/heroku/second.html` | changed |')
  })

  it("lists every data map row between the data markers, with the postcode lookup first among Heroku's", () => {
    writeFidelityTable({
      repoRoot,
      record: {
        commit: 'b'.repeat(40),
        latest: 'one',
        versions: [],
        notLifted: []
      },
      clashes: [],
      convertedChanges: [],
      from: 'a'.repeat(40)
    })

    const rows = rowsOfSection(
      fs.readFileSync(path.join(repoRoot, FIDELITY_FILE), 'utf8'),
      'data'
    )
    const herokuRows = rows.filter((row) => row.includes('| Heroku |'))
    expect(rows).toHaveLength(DATA_MAP.length)
    expect(herokuRows[0]).toContain('Postcode lookup')
    expect(rows.filter((row) => row.includes('| Real services |')).length).toBe(
      DATA_MAP.filter((entry) => entry.source !== HEROKU).length
    )
  })

  it('lists every clash between the lifted routes and the prototype in docs/heroku-lift.md', () => {
    const table = fs.readFileSync(path.join(REPO_ROOT, FIDELITY_FILE), 'utf8')

    const listed = rowsOfSection(table, 'clashes').map((row) =>
      row
        .split('|')
        .slice(1, -1)
        .map((cell) => cell.trim())
    )

    const unlisted = currentClashes({ repoRoot: REPO_ROOT }).filter(
      ({ path: clashPath, answeredBy, winner }) =>
        !listed.some(
          (cells) =>
            cells[0] === `\`${clashPath}\`` &&
            cells[1] === answeredBy &&
            cells[2] === winner
        )
    )

    expect(unlisted).toEqual([])
  })
})

describe('a section under another marker prefix', () => {
  it('writes between its own markers and leaves the lift sections as they were', () => {
    const text = [
      '<!-- lift:versions:start -->',
      'lift rows',
      '<!-- lift:versions:end -->',
      '<!-- walkthrough:heroku:start -->',
      '<!-- walkthrough:heroku:end -->'
    ].join('\n')

    const written = writeSection(text, 'heroku', ['walk rows'], {
      prefix: 'walkthrough'
    })

    expect(written).toBe(
      [
        '<!-- lift:versions:start -->',
        'lift rows',
        '<!-- lift:versions:end -->',
        '<!-- walkthrough:heroku:start -->',
        'walk rows',
        '<!-- walkthrough:heroku:end -->'
      ].join('\n')
    )
  })
})
