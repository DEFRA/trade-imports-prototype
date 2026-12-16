import { afterEach, describe, expect, it } from 'vitest'

const { macroRenderer } = require('../../../../test-support/macro-renderer')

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
