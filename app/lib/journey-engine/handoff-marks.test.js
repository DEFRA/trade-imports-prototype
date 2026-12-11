import { describe, expect, it } from 'vitest'
import { againNote, readHandoffLine, writeHandoff } from './handoff-marks'

const JOURNEY_YAML = `id: renew
pages:
  - id: start
    handoff: 2026-01-01
  - id: choice
`

describe('handing a page over', () => {
  it('writes the time of a second handover on the same day as a comment', () => {
    const again = againNote(new Date(2026, 0, 1, 9, 5))

    const text = writeHandoff(JOURNEY_YAML, 'start', '2026-01-01', again)

    expect(text).not.toBe(JOURNEY_YAML)
    expect(readHandoffLine(text, 'start')).toEqual({
      on: '2026-01-01',
      note: 'handed over again at 09:05'
    })
  })

  it('writes a first handover with no comment', () => {
    const text = writeHandoff(JOURNEY_YAML, 'choice', '2026-02-02')

    expect(readHandoffLine(text, 'choice')).toEqual({
      on: '2026-02-02',
      note: null
    })
  })

  it('reads the date and the comment of a handoff line', () => {
    const text = JOURNEY_YAML.replace(
      'handoff: 2026-01-01',
      'handoff: 2026-01-01 # handed over again at 10:00'
    )

    expect(readHandoffLine(text, 'start')).toEqual({
      on: '2026-01-01',
      note: 'handed over again at 10:00'
    })
  })
})
