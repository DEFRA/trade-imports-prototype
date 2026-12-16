import fs from 'fs'
import os from 'os'
import path from 'path'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import {
  journeyListBackedFields,
  journeyReferenceLists,
  journeyStatusCellKeys,
  journeyStylesheet,
  pageSnapshotMarks,
  pageStatusCells,
  snapshotPictureFile,
  snapshotPictureUrl
} from './snapshot-record'

const { writeSnapshotRecord } = require('../../../test-support/content-folder')

let snapshotsDir

beforeEach(() => {
  snapshotsDir = fs.mkdtempSync(path.join(os.tmpdir(), 'snapshots-'))
})
afterEach(() => fs.rmSync(snapshotsDir, { recursive: true, force: true }))

describe('the marks a snapshot record gives a page', () => {
  it('gives not seen rendered, the parts not read and each rule not modelled with its message', () => {
    writeSnapshotRecord(snapshotsDir, 'plants', {
      pages: {
        origin: {
          seenRendered: false,
          fieldsNotRead: [{ field: 'country', parts: ['items'] }],
          rulesNotModelled: [
            {
              copyKey: 'arrivalDate.inFuture',
              message: 'Date is in the future'
            }
          ]
        }
      }
    })

    expect(pageSnapshotMarks('plants', 'origin', snapshotsDir)).toEqual({
      notSeenRendered: true,
      notReadFromSource: [{ field: 'country', parts: ['items'] }],
      rulesNotModelled: [
        { copyKey: 'arrivalDate.inFuture', message: 'Date is in the future' }
      ],
      errorStates: []
    })
  })

  it('gives each error state with its messages and the address of its picture, and null for a state with none', () => {
    writeSnapshotRecord(snapshotsDir, 'plants', {
      pages: {
        origin: {
          seenRendered: true,
          errorStates: [
            {
              messages: [{ text: 'Enter a country', copyKey: 'country' }],
              picture: 'origin-1.jpeg'
            },
            {
              messages: [{ text: 'Not one we model', copyKey: null }],
              picture: null
            }
          ]
        }
      }
    })

    expect(
      pageSnapshotMarks('plants', 'origin', snapshotsDir).errorStates
    ).toEqual([
      {
        messages: [{ text: 'Enter a country', copyKey: 'country' }],
        pictureUrl: snapshotPictureUrl({
          journeyId: 'plants',
          fileName: 'origin-1.jpeg'
        })
      },
      {
        messages: [{ text: 'Not one we model', copyKey: null }],
        pictureUrl: null
      }
    ])
  })

  it('gives no picture address to an error state whose picture is not a plain file name', () => {
    writeSnapshotRecord(snapshotsDir, 'plants', {
      pages: {
        origin: {
          seenRendered: true,
          errorStates: [
            {
              messages: [{ text: 'Enter a country', copyKey: 'country' }],
              picture: 'bad name/../x.png'
            }
          ]
        }
      }
    })

    expect(
      pageSnapshotMarks('plants', 'origin', snapshotsDir).errorStates
    ).toEqual([
      {
        messages: [{ text: 'Enter a country', copyKey: 'country' }],
        pictureUrl: null
      }
    ])
  })

  it('gives a page seen rendered no not-seen mark', () => {
    writeSnapshotRecord(snapshotsDir, 'plants', {
      pages: { origin: { seenRendered: true } }
    })

    expect(pageSnapshotMarks('plants', 'origin', snapshotsDir)).toEqual({
      notSeenRendered: false,
      notReadFromSource: [],
      rulesNotModelled: [],
      errorStates: []
    })
  })

  it('gives nothing for a journey with no record', () => {
    expect(pageSnapshotMarks('juggling', 'start', snapshotsDir)).toBeNull()
  })

  it('gives nothing for a page the record does not name', () => {
    writeSnapshotRecord(snapshotsDir, 'plants', { pages: { origin: {} } })

    expect(pageSnapshotMarks('plants', 'elsewhere', snapshotsDir)).toBeNull()
  })
})

describe('the picture a request names', () => {
  const writePicture = (journeyId, fileName, bytes) => {
    fs.mkdirSync(path.join(snapshotsDir, journeyId, 'pictures'), {
      recursive: true
    })
    fs.writeFileSync(
      path.join(snapshotsDir, journeyId, 'pictures', fileName),
      bytes
    )
  }

  it('gives the path of the picture file under the journey pictures folder', () => {
    writePicture('plants', 'origin-1.jpeg', 'jpeg bytes')

    expect(
      snapshotPictureFile({
        journeyId: 'plants',
        fileName: 'origin-1.jpeg',
        snapshotsDir
      })
    ).toBe(path.join(snapshotsDir, 'plants', 'pictures', 'origin-1.jpeg'))
  })

  it('gives nothing for a file that is not there', () => {
    expect(
      snapshotPictureFile({
        journeyId: 'plants',
        fileName: 'origin-1.jpeg',
        snapshotsDir
      })
    ).toBeNull()
  })

  it('refuses a file name with a path separator or a parent folder, and a journey id that is not a plain name', () => {
    writePicture('plants', 'origin-1.jpeg', 'jpeg bytes')
    fs.writeFileSync(path.join(snapshotsDir, 'snapshot.json'), '{}')

    expect(
      [
        { journeyId: 'plants', fileName: '../snapshot.json' },
        { journeyId: 'plants', fileName: '..%2Fsnapshot.json' },
        { journeyId: 'plants', fileName: 'a/origin-1.jpeg' },
        { journeyId: '..', fileName: 'snapshot.json' },
        { journeyId: 'plants/pictures', fileName: 'origin-1.jpeg' }
      ].map((request) => snapshotPictureFile({ ...request, snapshotsDir }))
    ).toEqual([null, null, null, null, null])
  })
})

describe('the status cells a snapshot record gives a page', () => {
  const cell = {
    name: 'status1',
    kind: 'hubRow',
    keys: ['arrivalStatus'],
    sampleState: 'complete',
    states: {
      complete: {
        textName: 'statusComplete',
        classes: 'govuk-tag govuk-tag--green'
      }
    }
  }

  it('gives exactly the cells the record holds for the page', () => {
    writeSnapshotRecord(snapshotsDir, 'plants', {
      pages: { hub: { statusCells: [cell] } }
    })

    expect(pageStatusCells('plants', 'hub', snapshotsDir)).toEqual([cell])
  })

  it('gives none for a page with none, a page the record does not name and a journey with no record', () => {
    writeSnapshotRecord(snapshotsDir, 'plants', { pages: { origin: {} } })

    expect([
      pageStatusCells('plants', 'origin', snapshotsDir),
      pageStatusCells('plants', 'hub', snapshotsDir),
      pageStatusCells('other', 'hub', snapshotsDir)
    ]).toEqual([[], [], []])
  })
})

describe('the status cell keys a snapshot record gives a journey', () => {
  it('gives the keys of the cells of every page, each once', () => {
    writeSnapshotRecord(snapshotsDir, 'plants', {
      pages: {
        hub: {
          statusCells: [
            { keys: ['arrivalStatus', 'consignmentDone'] },
            { keys: ['arrivalStatus'] }
          ]
        },
        dashboard: { statusCells: [{ keys: ['originCountry'] }] },
        origin: {}
      }
    })

    expect(journeyStatusCellKeys('plants', snapshotsDir)).toEqual([
      'arrivalStatus',
      'consignmentDone',
      'originCountry'
    ])
  })

  it('gives none for a journey with no record', () => {
    expect(journeyStatusCellKeys('other', snapshotsDir)).toEqual([])
  })
})

describe('what a snapshot record says about reference data', () => {
  const field = {
    field: 'country',
    answerKey: 'country',
    list: 'countries',
    valueProperty: 'code',
    labelProperty: 'name'
  }

  it('gives the lists, the stylesheet and the list-backed fields of every page', () => {
    writeSnapshotRecord(snapshotsDir, 'plants', {
      referenceLists: { countries: 'app/data/plants/countries.json' },
      stylesheet: 'app/assets/plants/application.css',
      pages: {
        origin: { listBackedFields: [field] },
        summary: {}
      }
    })

    expect({
      lists: journeyReferenceLists('plants', snapshotsDir),
      stylesheet: journeyStylesheet('plants', snapshotsDir),
      fields: journeyListBackedFields('plants', snapshotsDir)
    }).toEqual({
      lists: { countries: 'app/data/plants/countries.json' },
      stylesheet: 'app/assets/plants/application.css',
      fields: [field]
    })
  })

  it('gives no list, no stylesheet and no field for a journey with no record', () => {
    expect({
      lists: journeyReferenceLists('none', snapshotsDir),
      stylesheet: journeyStylesheet('none', snapshotsDir),
      fields: journeyListBackedFields('none', snapshotsDir)
    }).toEqual({ lists: {}, stylesheet: null, fields: [] })
  })
})
