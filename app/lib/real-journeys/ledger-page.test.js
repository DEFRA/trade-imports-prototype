import { describe, it, expect, afterEach, vi } from 'vitest'

const { trackTempDirs } = require('../../../test-support/content-folder')
const {
  takenFormWithNote,
  requirementsCitingReq1,
  overlayWithPages
} = require('../../../test-support/overlay-folder')
const { recordEvent } = require('./ledger')
const { ledgerPageOf } = require('./ledger-page')

const PIN = 'a'.repeat(40)
const temp = trackTempDirs()

const overlayOf = () =>
  overlayWithPages({
    temp,
    entries: [takenFormWithNote()],
    files: { 'requirements.json': requirementsCitingReq1() },
    pin: PIN
  })

afterEach(() => {
  temp.removeAll()
  vi.restoreAllMocks()
})

describe('#ledgerPageOf', () => {
  it('sorts what was recorded into the four categories and counts the answers an item was given', () => {
    vi.spyOn(console, 'warn').mockImplementation(() => {})
    const overlay = overlayOf()
    recordEvent(overlay, {
      kind: 'refused-answer',
      page: 'arrival-status',
      detail: 'arrivalStatus: Select whether it has arrived'
    })
    recordEvent(overlay, {
      kind: 'guard-redirect',
      page: 'origin',
      detail: 'commodity-type'
    })
    recordEvent(overlay, {
      kind: 'placeholder',
      page: 'arrival-status',
      detail: 'arrivalDate',
      fields: ['arrivalDate']
    })
    recordEvent(overlay, {
      kind: 'kit-only-answer',
      page: 'arrival-status',
      detail: 'note',
      fields: ['note']
    })
    recordEvent(overlay, {
      kind: 'kit-only-answer',
      page: 'arrival-status',
      detail: 'note',
      fields: ['note']
    })

    const page = ledgerPageOf(overlay)

    expect(page.refused.map(({ what }) => what)).toEqual([
      'Answer refused: arrivalStatus: Select whether it has arrived',
      'Sent back to commodity-type'
    ])
    expect(page.answeredByPrototype.map(({ detail }) => detail)).toEqual([
      'arrivalDate'
    ])
    expect(page.notBuiltYet).toEqual([
      expect.objectContaining({
        name: 'note',
        answered: 2,
        requirements: [{ id: 'req-1', title: 'Arrival' }]
      })
    ])
  })

  it('counts an answer to a field whose name is part of another answered name', () => {
    vi.spyOn(console, 'warn').mockImplementation(() => {})
    const overlay = overlayOf()
    recordEvent(overlay, {
      kind: 'kit-only-answer',
      page: 'arrival-status',
      detail: 'note, notes',
      fields: ['note', 'notes']
    })

    const [item] = ledgerPageOf(overlay).notBuiltYet

    expect(item.answered).toBe(1)
  })

  it('leaves out entries seen at another pin', () => {
    vi.spyOn(console, 'warn').mockImplementation(() => {})
    const overlay = overlayOf()
    recordEvent(
      { ...overlay, pin: 'b'.repeat(40) },
      { kind: 'refused-answer', page: 'origin', detail: '' }
    )

    expect(ledgerPageOf(overlay).refused).toEqual([])
  })
})
