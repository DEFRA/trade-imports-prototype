import { describe, expect, it } from 'vitest'

const { filled } = require('./filled-text')

describe('a filled text', () => {
  it('puts a value with replacement patterns in literally', () => {
    expect(filled('Hello {name}', { name: 'A$&B' })).toBe('Hello A$&B')
  })

  it('fills a placeholder that appears twice', () => {
    expect(filled('{name} and {name}', { name: 'Sam' })).toBe('Sam and Sam')
  })

  it('fills each name with its own value', () => {
    expect(filled('{from}-{to}', { from: 1, to: 8 })).toBe('1-8')
  })
})
