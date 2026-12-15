import fs from 'fs'
import os from 'os'
import path from 'path'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { pageSnapshotMarks } from './snapshot-record'

let snapshotsDir

beforeEach(() => {
  snapshotsDir = fs.mkdtempSync(path.join(os.tmpdir(), 'snapshots-'))
})
afterEach(() => fs.rmSync(snapshotsDir, { recursive: true, force: true }))

const writeRecord = (journeyId, record) => {
  fs.mkdirSync(path.join(snapshotsDir, journeyId))
  fs.writeFileSync(
    path.join(snapshotsDir, journeyId, 'snapshot.json'),
    JSON.stringify(record)
  )
}

describe('the marks a snapshot record gives a page', () => {
  it('gives not seen rendered, the parts not read and each rule not modelled with its message', () => {
    writeRecord('plants', {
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
      ]
    })
  })

  it('gives a page seen rendered no not-seen mark', () => {
    writeRecord('plants', { pages: { origin: { seenRendered: true } } })

    expect(pageSnapshotMarks('plants', 'origin', snapshotsDir)).toEqual({
      notSeenRendered: false,
      notReadFromSource: [],
      rulesNotModelled: []
    })
  })

  it('gives nothing for a journey with no record', () => {
    expect(pageSnapshotMarks('juggling', 'start', snapshotsDir)).toBeNull()
  })

  it('gives nothing for a page the record does not name', () => {
    writeRecord('plants', { pages: { origin: {} } })

    expect(pageSnapshotMarks('plants', 'elsewhere', snapshotsDir)).toBeNull()
  })
})
