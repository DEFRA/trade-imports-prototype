import { afterEach, describe, expect, it, vi } from 'vitest'

const { listOf } = require('./posted-values')

afterEach(() => {
  vi.restoreAllMocks()
})

describe('a posted list', () => {
  it('keeps the filled entries of an array', () => {
    expect(listOf(['a', '', 'b'], 'field')).toEqual(['a', 'b'])
  })

  it('reads the filled entries of a JSON array', () => {
    expect(listOf('["a","","b"]', 'field')).toEqual(['a', 'b'])
  })

  it('is empty for JSON that is not an array', () => {
    expect(listOf('{"a":1}', 'field')).toEqual([])
  })

  it('is empty for a value that is not JSON', () => {
    vi.spyOn(console, 'warn').mockImplementation(() => {})

    expect(listOf('[not json', 'field')).toEqual([])
  })
})
