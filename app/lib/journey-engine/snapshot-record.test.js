import fs from 'fs'
import os from 'os'
import path from 'path'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import {
  journeyListBackedFields,
  journeyMoveReport,
  journeyMoveReports,
  journeyNotBuiltYet,
  journeyRealChanges,
  realChangesPictureFile,
  realChangesPictureUrl,
  journeyReferenceLists,
  journeySource,
  journeyStatusCellKeys,
  journeyStylesheet,
  moveReportPictureFile,
  moveReportPictureUrl,
  newestSnapshotJourney,
  pageSnapshotMarks,
  pageStatusCells,
  snapshotJourneyIds,
  snapshotPictureFile,
  snapshotPictureUrl
} from './snapshot-record'

const {
  moveReportData,
  realChangesData,
  realChangesPage,
  reportedPage,
  writeMoveReport,
  writeRealChangesReport,
  writeSnapshotRecord,
  writeTakenSnapshotRecord
} = require('../../../test-support/content-folder')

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
      pictureUrl: null,
      errorStates: []
    })
  })

  it('gives the address of the picture the tests rendered of the page', () => {
    writeSnapshotRecord(snapshotsDir, 'plants', {
      pages: { origin: { seenRendered: true, picture: 'origin-page.jpeg' } }
    })

    expect(pageSnapshotMarks('plants', 'origin', snapshotsDir).pictureUrl).toBe(
      snapshotPictureUrl({ journeyId: 'plants', fileName: 'origin-page.jpeg' })
    )
  })

  it('gives no address to a page picture that is not a plain file name', () => {
    writeSnapshotRecord(snapshotsDir, 'plants', {
      pages: { origin: { seenRendered: true, picture: '../origin-page.jpeg' } }
    })

    expect(
      pageSnapshotMarks('plants', 'origin', snapshotsDir).pictureUrl
    ).toBeNull()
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
      pictureUrl: null,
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
    const journeyId = 'demo-set'
    const countriesFile = `app/data/${journeyId}/countries.json`
    const stylesheetFile = `app/assets/${journeyId}/application.css`
    writeSnapshotRecord(snapshotsDir, journeyId, {
      referenceLists: { countries: countriesFile },
      stylesheet: stylesheetFile,
      pages: {
        origin: { listBackedFields: [field] },
        summary: {}
      }
    })

    expect({
      lists: journeyReferenceLists(journeyId, snapshotsDir),
      stylesheet: journeyStylesheet(journeyId, snapshotsDir),
      fields: journeyListBackedFields(journeyId, snapshotsDir)
    }).toEqual({
      lists: { countries: countriesFile },
      stylesheet: stylesheetFile,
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

describe('the newest snapshot of a frontend or a set', () => {
  const takenAt = (frontend, set, time) => ({ frontend, set, takenAt: time })

  beforeEach(() => {
    writeTakenSnapshotRecord(
      snapshotsDir,
      'germinal-products',
      takenAt('animals', 'germinal-products', '2026-12-16T09:00:00.000Z')
    )
    writeTakenSnapshotRecord(
      snapshotsDir,
      'live-animals',
      takenAt('animals', 'live-animals', '2026-12-16T10:30:00.000Z')
    )
    writeTakenSnapshotRecord(
      snapshotsDir,
      'high-risk-plants',
      takenAt('plants', 'high-risk-plants', '2026-12-16T11:00:00.000Z')
    )
  })

  it('gives the journey of the latest take of a frontend', () => {
    expect(newestSnapshotJourney({ frontend: 'animals', snapshotsDir })).toBe(
      'live-animals'
    )
  })

  it('gives the journey taken of the named set', () => {
    expect(
      newestSnapshotJourney({
        frontend: 'animals',
        set: 'germinal-products',
        snapshotsDir
      })
    ).toBe('germinal-products')
  })

  it('never gives a copy of a journey, however recent', () => {
    writeTakenSnapshotRecord(
      snapshotsDir,
      'live-animals-trial',
      takenAt('animals', 'live-animals', '2026-12-17T10:30:00.000Z'),
      { copiedFrom: { journey: 'live-animals' } }
    )

    expect(newestSnapshotJourney({ frontend: 'animals', snapshotsDir })).toBe(
      'live-animals'
    )
  })

  it('throws, naming the frontend and the snapshots folder, when the frontend has no snapshot', () => {
    expect(() =>
      newestSnapshotJourney({ frontend: 'ins', snapshotsDir })
    ).toThrow(`No snapshot of the ins frontend in ${snapshotsDir}`)
  })

  it('throws, naming the set, when the frontend has no snapshot of it', () => {
    expect(() =>
      newestSnapshotJourney({
        frontend: 'plants',
        set: 'live-animals',
        snapshotsDir
      })
    ).toThrow(
      `No snapshot of set live-animals of the plants frontend in ${snapshotsDir}`
    )
  })
})

describe('where a journey was taken from', () => {
  it('gives the frontend, the commit and its short form, and what a copy was copied from', () => {
    writeSnapshotRecord(snapshotsDir, 'plants-trial', {
      source: { frontend: 'plants', commit: 'abcdef0123456789' },
      copiedFrom: { journey: 'plants' }
    })

    expect(journeySource('plants-trial', snapshotsDir)).toEqual({
      frontend: 'plants',
      commit: 'abcdef0123456789',
      shortCommit: 'abcdef0',
      copiedFrom: 'plants'
    })
  })

  it('gives nothing for a journey with no record', () => {
    expect(journeySource('juggling', snapshotsDir)).toBeNull()
  })
})

describe('the Not built yet list beside a record', () => {
  it('gives when it was worked out, its commit and its items', () => {
    const journeyDir = writeSnapshotRecord(snapshotsDir, 'plants', {})
    fs.writeFileSync(
      path.join(journeyDir, 'not-built-yet.json'),
      JSON.stringify({
        journey: 'plants',
        workedOutAt: '2026-12-16T10:00:00.000Z',
        commit: 'abcdef0123456789',
        items: [{ kind: 'new-page', page: 'origin', requirements: ['r-1'] }]
      })
    )

    expect(journeyNotBuiltYet('plants', snapshotsDir)).toEqual({
      workedOutAt: '2026-12-16T10:00:00.000Z',
      commit: 'abcdef0123456789',
      shortCommit: 'abcdef0',
      items: [{ kind: 'new-page', page: 'origin', requirements: ['r-1'] }],
      lastMove: null
    })
  })

  it('gives the last move with the short form of both commits', () => {
    const journeyDir = writeSnapshotRecord(snapshotsDir, 'plants', {})
    const lastMove = {
      from: '1111111aaaaaaaa',
      to: 'abcdef0123456789',
      built: [{ kind: 'new-page', page: 'origin', requirements: [] }],
      builtDifferently: [
        { page: 'crossing', where: 'heading', kind: 'gone', requirements: [] }
      ]
    }
    fs.writeFileSync(
      path.join(journeyDir, 'not-built-yet.json'),
      JSON.stringify({
        journey: 'plants',
        workedOutAt: '2026-12-16T10:00:00.000Z',
        commit: 'abcdef0123456789',
        items: [],
        lastMove
      })
    )

    expect(journeyNotBuiltYet('plants', snapshotsDir).lastMove).toEqual({
      ...lastMove,
      shortFrom: '1111111',
      shortTo: 'abcdef0'
    })
  })

  it('gives nothing for a journey whose list has not been worked out', () => {
    writeSnapshotRecord(snapshotsDir, 'plants', {})

    expect(journeyNotBuiltYet('plants', snapshotsDir)).toBeNull()
  })
})

describe('the journeys that have a snapshot record', () => {
  it('lists each journey folder that holds a record, and leaves out one that holds none', () => {
    writeSnapshotRecord(snapshotsDir, 'plants', {})
    writeSnapshotRecord(snapshotsDir, 'animals', {})
    fs.mkdirSync(path.join(snapshotsDir, 'no-record'))

    expect(snapshotJourneyIds(snapshotsDir).sort()).toEqual([
      'animals',
      'plants'
    ])
  })

  it('lists none when there is no snapshots folder', () => {
    expect(snapshotJourneyIds(path.join(snapshotsDir, 'missing'))).toEqual([])
  })
})

describe('the move reports a journey has kept', () => {
  const LATER_REPORT_ID = '2026-12-16-0000000-1111111'
  const EARLIER_REPORT_ID = '2026-12-16-2222222-3333333'

  const writeTwoReportsOnOneDay = () => {
    writeSnapshotRecord(snapshotsDir, 'plants', {})
    writeMoveReport(snapshotsDir, 'plants', EARLIER_REPORT_ID, {
      report: moveReportData({
        from: '2'.repeat(40),
        to: '3'.repeat(40),
        movedAt: '2026-12-16T09:00:00.000Z'
      })
    })
    writeMoveReport(snapshotsDir, 'plants', LATER_REPORT_ID, {
      report: moveReportData({
        from: '0'.repeat(40),
        to: '1'.repeat(40),
        movedAt: '2026-12-16T18:00:00.000Z',
        pageEntries: [
          reportedPage('origin', {
            oldPicture: 'old-origin-page.jpeg',
            newPicture: null
          })
        ]
      }),
      pictures: { 'old-origin-page.jpeg': 'before' }
    })
  }

  it('lists the reports with the one recorded last first, even where its id sorts after the other', () => {
    writeTwoReportsOnOneDay()

    expect(journeyMoveReports('plants', snapshotsDir)).toEqual([
      {
        id: LATER_REPORT_ID,
        from: '0'.repeat(40),
        to: '1'.repeat(40),
        shortFrom: '0000000',
        shortTo: '1111111',
        movedAt: '2026-12-16T18:00:00.000Z'
      },
      {
        id: EARLIER_REPORT_ID,
        from: '2'.repeat(40),
        to: '3'.repeat(40),
        shortFrom: '2222222',
        shortTo: '3333333',
        movedAt: '2026-12-16T09:00:00.000Z'
      }
    ])
  })

  it('lists nothing for a journey with no record and for one never moved', () => {
    writeSnapshotRecord(snapshotsDir, 'plants', {})

    expect(journeyMoveReports('plants', snapshotsDir)).toEqual([])
    expect(journeyMoveReports('juggling', snapshotsDir)).toEqual([])
  })

  it('gives a report with the address of each picture it kept and null where it kept none', () => {
    writeTwoReportsOnOneDay()

    const report = journeyMoveReport('plants', LATER_REPORT_ID, snapshotsDir)

    expect(report.pageEntries).toEqual([
      expect.objectContaining({
        pageId: 'origin',
        oldPictureUrl: moveReportPictureUrl({
          journeyId: 'plants',
          reportId: LATER_REPORT_ID,
          fileName: 'old-origin-page.jpeg'
        }),
        newPictureUrl: null
      })
    ])
    expect([report.shortFrom, report.shortTo]).toEqual(['0000000', '1111111'])
  })

  it('gives null for a journey with no record, an id that is not a plain name and a report that is not there', () => {
    writeTwoReportsOnOneDay()

    expect([
      journeyMoveReport('juggling', LATER_REPORT_ID, snapshotsDir),
      journeyMoveReport('plants', '../plants', snapshotsDir),
      journeyMoveReport('plants', '2026-12-16-9999999-8888888', snapshotsDir)
    ]).toEqual([null, null, null])
  })

  it('gives the picture file a request names, and null for a name that leaves the folder and a file that is not there', () => {
    writeTwoReportsOnOneDay()
    const request = (fileName) =>
      moveReportPictureFile({
        journeyId: 'plants',
        reportId: LATER_REPORT_ID,
        fileName,
        snapshotsDir
      })

    expect(request('old-origin-page.jpeg')).toBe(
      path.join(
        snapshotsDir,
        'plants',
        'moves',
        LATER_REPORT_ID,
        'old-origin-page.jpeg'
      )
    )
    expect([
      request('../report.json'),
      request('new-origin-page.jpeg')
    ]).toEqual([null, null])
  })

  it('lists only the folders that hold a report', () => {
    writeTwoReportsOnOneDay()
    fs.mkdirSync(path.join(snapshotsDir, 'plants', 'moves', 'empty-folder'))

    expect(
      journeyMoveReports('plants', snapshotsDir).map(({ id }) => id)
    ).toEqual([LATER_REPORT_ID, EARLIER_REPORT_ID])
  })

  describe('with a journey and a report outside the snapshots folder', () => {
    let nestedSnapshotsDir

    beforeEach(() => {
      nestedSnapshotsDir = path.join(snapshotsDir, 'inner')
      fs.mkdirSync(nestedSnapshotsDir)
      writeSnapshotRecord(snapshotsDir, 'outside', {})
      writeMoveReport(snapshotsDir, 'outside', LATER_REPORT_ID, {
        pictures: { 'old-origin-page.jpeg': 'outside' }
      })
    })

    it('lists no reports for a journey id that is not a plain name', () => {
      expect(journeyMoveReports('../outside', nestedSnapshotsDir)).toEqual([])
    })

    it('gives no picture file for a journey id that is not a plain name', () => {
      expect(
        moveReportPictureFile({
          journeyId: '../outside',
          reportId: LATER_REPORT_ID,
          fileName: 'old-origin-page.jpeg',
          snapshotsDir: nestedSnapshotsDir
        })
      ).toBeNull()
    })

    it('gives no picture file for a report id that is not a plain name', () => {
      writeMoveReport(nestedSnapshotsDir, 'plants', LATER_REPORT_ID)
      fs.mkdirSync(path.join(nestedSnapshotsDir, 'plants', 'stray'))
      fs.writeFileSync(
        path.join(
          nestedSnapshotsDir,
          'plants',
          'stray',
          'old-origin-page.jpeg'
        ),
        'stray'
      )

      expect(
        moveReportPictureFile({
          journeyId: 'plants',
          reportId: '../stray',
          fileName: 'old-origin-page.jpeg',
          snapshotsDir: nestedSnapshotsDir
        })
      ).toBeNull()
    })
  })
})

describe('the real-changes report beside a record', () => {
  const recordedBy = 'a'.repeat(40)
  const tip = 'b'.repeat(40)

  beforeEach(() => writeSnapshotRecord(snapshotsDir, 'plants', {}))

  it('gives nothing for a journey with no record', () => {
    expect(journeyRealChanges('missing', snapshotsDir)).toBeNull()
  })

  it('gives nothing for a journey whose real changes have not been worked out', () => {
    expect(journeyRealChanges('plants', snapshotsDir)).toBeNull()
  })

  it('gives the count, the branch, the short commits, the flow flag and each page with the addresses of its pictures', () => {
    const origin = realChangesPage('origin', {
      items: [{ kind: 'changed-string', page: 'origin', where: 'heading' }],
      oldPicture: 'old-origin-page.jpeg',
      newPicture: 'new-origin-page.jpeg'
    })
    const extra = realChangesPage('extra', { change: 'added' })
    writeRealChangesReport(snapshotsDir, 'plants', {
      report: realChangesData({
        behind: 3,
        recordedCommit: recordedBy,
        tipCommit: tip,
        flowChanged: true,
        unchangedPages: 4,
        pages: [origin, extra]
      })
    })

    expect(journeyRealChanges('plants', snapshotsDir)).toEqual({
      journey: 'plants',
      branch: 'main',
      recordedCommit: recordedBy,
      tipCommit: tip,
      shortRecordedCommit: 'aaaaaaa',
      shortTipCommit: 'bbbbbbb',
      behind: 3,
      workedOutAt: '2026-12-16T12:00:00.000Z',
      flowChanged: true,
      unchangedPages: 4,
      pages: [
        {
          ...origin,
          oldPictureUrl: realChangesPictureUrl({
            journeyId: 'plants',
            fileName: 'old-origin-page.jpeg'
          }),
          newPictureUrl: realChangesPictureUrl({
            journeyId: 'plants',
            fileName: 'new-origin-page.jpeg'
          })
        },
        { ...extra, oldPictureUrl: null, newPictureUrl: null }
      ]
    })
  })

  it('addresses a real-changes picture under the journey and not under a move report', () => {
    expect(
      realChangesPictureUrl({ journeyId: 'plants', fileName: 'new-a.jpeg' })
    ).toBe('/snapshot-pictures/plants/real-changes/new-a.jpeg')
  })

  it('gives the path of a kept picture file and nothing for a file that is not there', () => {
    const folder = writeRealChangesReport(snapshotsDir, 'plants', {
      pictures: { 'new-origin-page.jpeg': 'bytes' }
    })
    const request = (fileName) =>
      realChangesPictureFile({ journeyId: 'plants', fileName, snapshotsDir })

    expect([
      request('new-origin-page.jpeg'),
      request('old-origin-page.jpeg')
    ]).toEqual([path.join(folder, 'new-origin-page.jpeg'), null])
  })

  it('refuses a file name that leaves the folder and a journey id that is not a plain name', () => {
    writeRealChangesReport(snapshotsDir, 'plants')
    const request = (journeyId, fileName) =>
      realChangesPictureFile({ journeyId, fileName, snapshotsDir })

    expect([
      request('plants', '../report.json'),
      request('plants', 'a/new-origin-page.jpeg'),
      request('../plants', 'new-origin-page.jpeg')
    ]).toEqual([null, null, null])
  })

  it('keeps each move report picture address under its report', () => {
    writeMoveReport(snapshotsDir, 'plants', '2026-12-16-aaaaaaa-bbbbbbb', {
      report: moveReportData({
        pageEntries: [
          reportedPage('origin', { oldPicture: 'old-origin-page.jpeg' })
        ]
      })
    })

    expect(
      journeyMoveReport('plants', '2026-12-16-aaaaaaa-bbbbbbb', snapshotsDir)
        .pageEntries[0].oldPictureUrl
    ).toBe(
      moveReportPictureUrl({
        journeyId: 'plants',
        reportId: '2026-12-16-aaaaaaa-bbbbbbb',
        fileName: 'old-origin-page.jpeg'
      })
    )
  })
})
