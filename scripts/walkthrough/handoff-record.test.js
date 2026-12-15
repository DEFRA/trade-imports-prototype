import fs from 'node:fs'
import path from 'node:path'
import { afterEach, describe, expect, it } from 'vitest'

const { trackTempDirs } = require('../../test-support/content-folder')
const {
  HANDOFF_FILE,
  LEDGER_FILE,
  PROTOTYPE_ONLY_FILE,
  writeHandoffRecord
} = require('./handoff-record')

const { tempDir, removeAll } = trackTempDirs()

afterEach(() => removeAll())

const handoff = {
  tag: 'handoff/a-journey/2026-10-23',
  tagCommit: 'abc',
  journeyId: 'a-journey',
  date: '2026-10-23',
  set: 'a-set'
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

  it('writes the ledger and the prototype-only list it is given', () => {
    const traceFolder = tempDir('trace-set')
    const ledger = [{ kind: 'refused-answer', page: 'origin', count: 2 }]
    const prototypeOnly = {
      notBuiltYet: [{ kind: 'answer', pageId: 'origin', name: 'extra' }],
      builtDifferently: []
    }

    writeHandoffRecord({
      traceFolder,
      handoff,
      handedOver,
      ledger,
      prototypeOnly
    })

    expect({
      ledger: readJson(traceFolder, LEDGER_FILE),
      prototypeOnly: readJson(traceFolder, PROTOTYPE_ONLY_FILE)
    }).toEqual({ ledger, prototypeOnly })
  })

  it('writes an empty ledger and an empty prototype-only list when the set has none', () => {
    const traceFolder = tempDir('trace-set')

    writeHandoffRecord({ traceFolder, handoff, handedOver })

    expect({
      ledger: readJson(traceFolder, LEDGER_FILE),
      prototypeOnly: readJson(traceFolder, PROTOTYPE_ONLY_FILE)
    }).toEqual({
      ledger: [],
      prototypeOnly: { notBuiltYet: [], builtDifferently: [] }
    })
  })
})
