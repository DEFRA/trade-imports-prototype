import { afterEach, describe, expect, it } from 'vitest'

const { macroRenderer } = require('../../../../test-support/macro-renderer')
const {
  NOT_WORKED_OUT_BEHIND
} = require('../../../lib/journey-engine/snapshot-record')

const { renderMacro, removeAll } = macroRenderer()

afterEach(removeAll)

const textOf = (source) =>
  renderMacro('tools/includes/snapshot-source.html', 'snapshotSourceText', {
    source
  })
    .root()
    .text()
    .trim()

describe('the source line of a snapshot journey', () => {
  it('names the frontend and the short commit', () => {
    expect(
      textOf({ frontend: 'plants', shortCommit: 'abcdef0', copiedFrom: null })
    ).toBe('Source: plants frontend at commit abcdef0.')
  })

  it('names the journey a copy was copied from first', () => {
    expect(
      textOf({
        frontend: 'plants',
        shortCommit: 'abcdef0',
        copiedFrom: 'plants'
      })
    ).toBe('Copy of plants. Source: plants frontend at commit abcdef0.')
  })
})

describe('the behind line of a snapshot journey', () => {
  const behindTextOf = (realChanges) =>
    renderMacro(
      'tools/includes/snapshot-source.html',
      'realChangesBehindText',
      { realChanges, notWorkedOutBehind: NOT_WORKED_OUT_BEHIND }
    )
      .root()
      .text()
      .trim()

  const worked = {
    branch: 'main',
    workedOutAt: '2026-12-16T12:00:00.000Z',
    shortTipCommit: 'bbbbbbb'
  }

  it('gives the count of commits behind the branch with when it was worked out and the tip', () => {
    expect(behindTextOf({ ...worked, behind: 2 })).toBe(
      '2 commits behind the main branch, worked out 2026-12-16T12:00:00.000Z against commit bbbbbbb.'
    )
  })

  it('says one commit in the singular', () => {
    expect(behindTextOf({ ...worked, behind: 1 })).toBe(
      '1 commit behind the main branch, worked out 2026-12-16T12:00:00.000Z against commit bbbbbbb.'
    )
  })

  it('says a journey that is not behind is up to date with the branch', () => {
    expect(behindTextOf({ ...worked, behind: 0 })).toBe(
      'Up to date with the main branch, worked out 2026-12-16T12:00:00.000Z against commit bbbbbbb.'
    )
  })

  it('says it has not been worked out when there is no report', () => {
    expect(behindTextOf(null)).toBe(NOT_WORKED_OUT_BEHIND)
  })
})
