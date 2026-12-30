import fs from 'node:fs'
import path from 'node:path'
import { afterEach, describe, expect, it } from 'vitest'

const { trackTempDirs } = require('../../test-support/content-folder')
const { HANDOFF_FILE, writeHandoffRecord } = require('./handoff-record')

const { tempDir, removeAll } = trackTempDirs()

afterEach(() => removeAll())

const handoff = {
  tag: 'handoff/a-journey/2026-10-23',
  tagCommit: 'abc',
  journeyId: 'a-journey',
  date: '2026-10-23'
}

const handedOver = [
  {
    id: 'start',
    on: '2026-10-23',
    datedUrl: '/handoffs/a-journey/2026-10-23/start',
    changed: true
  },
  {
    id: 'later',
    on: '2026-11-01',
    datedUrl: '/handoffs/a-journey/2026-11-01/later',
    changed: false
  }
]

const readJson = (folder, file) =>
  JSON.parse(fs.readFileSync(path.join(folder, file), 'utf8'))

describe('the handoff record', () => {
  it('names the tag, its commit and each page handed over on the date with its dated frozen URL and changed flag', () => {
    const traceFolder = tempDir('trace-set')

    writeHandoffRecord({ traceFolder, handoff, handedOver })

    expect(readJson(traceFolder, HANDOFF_FILE)).toEqual({
      ...handoff,
      pages: [
        {
          id: 'start',
          frozenUrl: '/handoffs/a-journey/2026-10-23/start',
          changed: true
        }
      ]
    })
  })

  it('leaves handoff.json as the only file in the trace folder', () => {
    const traceFolder = tempDir('trace-set')

    writeHandoffRecord({ traceFolder, handoff, handedOver })

    expect(fs.readdirSync(traceFolder)).toEqual([HANDOFF_FILE])
  })
})
