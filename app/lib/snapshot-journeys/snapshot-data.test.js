import fs from 'fs'
import path from 'path'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'

const {
  listLabelOf,
  newestSnapshotList,
  referenceListOf,
  stylesheetAddressOf
} = require('./snapshot-data')
const {
  trackTempDirs,
  writeSnapshotDataFile,
  writeSnapshotRecord,
  writeTakenSnapshotRecord
} = require('../../../test-support/content-folder')
const { viewEngine } = require('../../../test-support/view-engine')

const folders = trackTempDirs()
const JOURNEY_ID = 'taken'
const COUNTRIES = [
  { code: 'FR', name: 'France' },
  { code: 'ES', name: 'Spain' }
]

let prototypeRoot
let snapshotsDir

const recordNaming = (referenceLists) => ({
  referenceLists,
  stylesheet: `app/assets/${JOURNEY_ID}/application.css`,
  pages: {}
})

beforeEach(() => {
  prototypeRoot = folders.tempDir('prototype')
  snapshotsDir = path.join(prototypeRoot, 'snapshots')
})

afterEach(() => folders.removeAll())

describe('#newestSnapshotList', () => {
  const writeTake = ({ journeyId, set, takenAt, countries }) => {
    const file = `app/data/${journeyId}/countries.json`
    writeTakenSnapshotRecord(
      snapshotsDir,
      journeyId,
      { frontend: 'animals', set, takenAt },
      { referenceLists: { countries: file } }
    )
    writeSnapshotDataFile(prototypeRoot, file, countries)
  }

  beforeEach(() => {
    writeTake({
      journeyId: 'germinal-products',
      set: 'germinal-products',
      takenAt: '2026-12-16T09:00:00.000Z',
      countries: [{ code: 'ES', name: 'Spain' }]
    })
    writeTake({
      journeyId: 'live-animals',
      set: 'live-animals',
      takenAt: '2026-12-16T10:00:00.000Z',
      countries: COUNTRIES
    })
  })

  it('gives the list of the latest take of the frontend when no set is named', () => {
    expect(
      newestSnapshotList({
        frontend: 'animals',
        listName: 'countries',
        snapshotsDir
      })
    ).toEqual(COUNTRIES)
  })

  it('gives the list of the latest take of the named set', () => {
    expect(
      newestSnapshotList({
        frontend: 'animals',
        set: 'germinal-products',
        listName: 'countries',
        snapshotsDir
      })
    ).toEqual([{ code: 'ES', name: 'Spain' }])
  })
})

describe('#referenceListOf', () => {
  it('gives the list as the file the record names holds it', () => {
    writeSnapshotRecord(
      snapshotsDir,
      JOURNEY_ID,
      recordNaming({ countries: `app/data/${JOURNEY_ID}/countries.json` })
    )
    writeSnapshotDataFile(
      prototypeRoot,
      `app/data/${JOURNEY_ID}/countries.json`,
      COUNTRIES
    )

    expect(
      referenceListOf({
        journeyId: JOURNEY_ID,
        listName: 'countries',
        snapshotsDir
      })
    ).toEqual(COUNTRIES)
  })

  it('fails naming the journey and the list when the record does not name the list', () => {
    writeSnapshotRecord(snapshotsDir, JOURNEY_ID, recordNaming({}))

    expect(() =>
      referenceListOf({
        journeyId: JOURNEY_ID,
        listName: 'countries',
        snapshotsDir
      })
    ).toThrow(
      'Snapshot journey taken cannot read its reference list countries: the record does not name the list (no file recorded).'
    )
  })

  it('fails naming the journey, the list and the file when the file is missing', () => {
    writeSnapshotRecord(
      snapshotsDir,
      JOURNEY_ID,
      recordNaming({ countries: `app/data/${JOURNEY_ID}/countries.json` })
    )

    expect(() =>
      referenceListOf({
        journeyId: JOURNEY_ID,
        listName: 'countries',
        snapshotsDir
      })
    ).toThrow(
      `Snapshot journey taken cannot read its reference list countries: the file is missing (${path.join(snapshotsDir, '..', `app/data/${JOURNEY_ID}/countries.json`)}).`
    )
  })

  it('fails naming the journey, the list and the file when the file is not JSON', () => {
    writeSnapshotRecord(
      snapshotsDir,
      JOURNEY_ID,
      recordNaming({ countries: `app/data/${JOURNEY_ID}/countries.json` })
    )
    const dataDir = path.join(prototypeRoot, 'app/data', JOURNEY_ID)
    fs.mkdirSync(dataDir, { recursive: true })
    fs.writeFileSync(path.join(dataDir, 'countries.json'), 'not json')

    expect(() =>
      referenceListOf({
        journeyId: JOURNEY_ID,
        listName: 'countries',
        snapshotsDir
      })
    ).toThrow(
      `Snapshot journey taken cannot read its reference list countries: the file is not JSON (${path.join(snapshotsDir, '..', `app/data/${JOURNEY_ID}/countries.json`)}).`
    )
  })
})

describe('#listLabelOf', () => {
  it('gives the label property of the entry holding the value', () => {
    writeSnapshotRecord(
      snapshotsDir,
      JOURNEY_ID,
      recordNaming({ countries: `app/data/${JOURNEY_ID}/countries.json` })
    )
    writeSnapshotDataFile(
      prototypeRoot,
      `app/data/${JOURNEY_ID}/countries.json`,
      COUNTRIES
    )

    expect(
      listLabelOf({
        journeyId: JOURNEY_ID,
        listName: 'countries',
        valueProperty: 'code',
        labelProperty: 'name',
        value: 'ES',
        snapshotsDir
      })
    ).toBe('Spain')
  })
})

describe('#stylesheetAddressOf', () => {
  it('gives the public address of the stylesheet the record names', () => {
    writeSnapshotRecord(snapshotsDir, JOURNEY_ID, recordNaming({}))

    expect(stylesheetAddressOf({ journeyId: JOURNEY_ID, snapshotsDir })).toBe(
      '/public/taken/application.css'
    )
  })

  it('gives no address for a journey with no record', () => {
    expect(stylesheetAddressOf({ journeyId: 'other', snapshotsDir })).toBeNull()
  })
})

describe('a laid-out page reading its journey data', () => {
  const PICKER_TEMPLATE = `<select>{% for country in journey.id | snapshotList('countries') %}<option value="{{ country.code }}">{{ country.name }}</option>{% endfor %}</select>
<table>{% for country in journey.id | snapshotList('countries') %}<tr><td>{{ country.name }}</td></tr>{% endfor %}</table>`

  const renderPicker = () => {
    const layoutDir = folders.tempDir('layout')
    fs.writeFileSync(path.join(layoutDir, 'picker.html'), PICKER_TEMPLATE)
    return viewEngine({ layoutDir, snapshotsDir }).render('picker.html', {
      journey: { id: JOURNEY_ID }
    })
  }

  it('renders the options and rows from the data file, and the new texts when the file changes', () => {
    writeSnapshotRecord(
      snapshotsDir,
      JOURNEY_ID,
      recordNaming({ countries: `app/data/${JOURNEY_ID}/countries.json` })
    )
    writeSnapshotDataFile(
      prototypeRoot,
      `app/data/${JOURNEY_ID}/countries.json`,
      COUNTRIES
    )

    expect(renderPicker()).toBe(
      '<select><option value="FR">France</option><option value="ES">Spain</option></select>\n<table><tr><td>France</td></tr><tr><td>Spain</td></tr></table>'
    )

    writeSnapshotDataFile(
      prototypeRoot,
      `app/data/${JOURNEY_ID}/countries.json`,
      [{ code: 'DE', name: 'Germany' }]
    )

    expect(renderPicker()).toBe(
      '<select><option value="DE">Germany</option></select>\n<table><tr><td>Germany</td></tr></table>'
    )
  })

  it('fails the render naming the journey, the list and the file when the data file is missing', () => {
    writeSnapshotRecord(
      snapshotsDir,
      JOURNEY_ID,
      recordNaming({ countries: `app/data/${JOURNEY_ID}/countries.json` })
    )

    expect(renderPicker).toThrow(
      /Snapshot journey taken cannot read its reference list countries: the file is missing/
    )
  })
})
