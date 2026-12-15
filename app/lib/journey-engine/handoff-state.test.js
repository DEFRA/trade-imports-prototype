import fs from 'node:fs'
import path from 'node:path'
import { afterEach, describe, expect, it, vi } from 'vitest'

const { trackTempDirs } = require('../../../test-support/content-folder')
const {
  writeHandoffStateFolder
} = require('../../../test-support/handoff-state-file')
const { withHandoffState } = require('./handoff-state')

const { tempDir, track, removeAll } = trackTempDirs()

afterEach(() => {
  removeAll()
  vi.restoreAllMocks()
})

const handoffs = [{ id: 'start' }, { id: 'years' }]

describe('withHandoffState', () => {
  it('attaches the state entry of each page to its row and leaves a row with no entry without state', () => {
    const stateDir = writeHandoffStateFolder('juggling', {
      start: {
        realPage: { id: 'start', url: '/start' },
        maturity: 'agreed',
        signedOff: ['2026-11-03'],
        asBuilt: []
      }
    })
    track(stateDir)

    expect(
      withHandoffState(handoffs, 'juggling', { stateDir }).map(
        ({ id, state }) => ({ id, state })
      )
    ).toEqual([
      {
        id: 'start',
        state: {
          realPage: { id: 'start', url: '/start' },
          maturity: 'agreed',
          signedOff: ['2026-11-03'],
          asBuilt: []
        }
      },
      { id: 'years', state: null }
    ])
  })

  it('gives every row no state when the journey has no state file', () => {
    const stateDir = tempDir('handoff-state')

    expect(
      withHandoffState(handoffs, 'juggling', { stateDir }).map(
        ({ state }) => state
      )
    ).toEqual([null, null])
  })

  it('gives every row no state and warns naming the file when it is unreadable', () => {
    const stateDir = tempDir('handoff-state')
    const file = path.join(stateDir, 'juggling.json')
    fs.writeFileSync(file, '{ not json')
    const warnings = []
    vi.spyOn(console, 'warn').mockImplementation((...args) =>
      warnings.push(args)
    )

    const rows = withHandoffState(handoffs, 'juggling', { stateDir })

    expect({
      states: rows.map(({ state }) => state),
      warned: warnings.map(([message, named, error]) => [
        message,
        named,
        error instanceof Error
      ])
    }).toEqual({
      states: [null, null],
      warned: [['Could not read handoff state %s', file, true]]
    })
  })
})
