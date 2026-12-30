import { describe, expect, it } from 'vitest'

const { PACES, keyDelayFor, paceFromEnv, readingTimeMs } = require('./pace')

describe('reading time', () => {
  it('is the base plus a time for each word, inside the bounds of a page', () => {
    expect(readingTimeMs(10, PACES.human)).toBe(2100)
  })

  it('never falls below the lower bound of a page', () => {
    expect(readingTimeMs(0, PACES.human)).toBe(2000)
  })

  it('never rises above the upper bound of each role', () => {
    expect(readingTimeMs(1000, PACES.human, 'page')).toBe(6000)
    expect(readingTimeMs(1000, PACES.human, 'final')).toBe(8000)
    expect(readingTimeMs(1000, PACES.human, 'errors')).toBe(5000)
  })

  it('is nothing at the fast pace', () => {
    expect(readingTimeMs(500, PACES.fast, 'final')).toBe(0)
  })
})

describe('typing delay', () => {
  it('is the pace delay for a short value', () => {
    expect(keyDelayFor('abc', PACES.human)).toBe(70)
  })

  it('shortens for a value too long to type in the maximum typing time', () => {
    expect(keyDelayFor('x'.repeat(100), PACES.human)).toBe(25)
  })

  it('is nothing at the fast pace', () => {
    expect(keyDelayFor('x'.repeat(100), PACES.fast)).toBe(0)
  })
})

describe('the pace from the environment', () => {
  it('is human when none is named', () => {
    expect(paceFromEnv(undefined)).toEqual({ name: 'human', warning: null })
  })

  it('is the pace named', () => {
    expect(paceFromEnv('fast')).toEqual({ name: 'fast', warning: null })
  })

  it('falls back to human with a warning for an unknown name', () => {
    expect(paceFromEnv('slow')).toEqual({
      name: 'human',
      warning: expect.stringContaining('"slow"')
    })
  })
})
