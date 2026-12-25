import { describe, expect, it } from 'vitest'
const {
  normalisePostcode,
  isFullPostcode,
  isNorthernIrelandPostcode,
  outwardCodeOf,
  isOutwardCode,
  formatPostcode
} = require('./postcode')

describe('#normalisePostcode', () => {
  it('upper-cases a postcode and removes every space', () => {
    expect(normalisePostcode(' bb4  4aa ')).toBe('BB44AA')
  })

  it('gives an empty string for nothing', () => {
    expect([normalisePostcode(undefined), normalisePostcode(null)]).toEqual([
      '',
      ''
    ])
  })
})

describe('#isFullPostcode', () => {
  it.each(['BB44AA', 'M11AE', 'EC1A1BB', 'GIR0AA'])('accepts %s', (value) => {
    expect(isFullPostcode(value)).toBe(true)
  })

  it.each(['BB4', 'BB44A', 'BB44AAA', '1234AB', ''])('refuses %s', (value) => {
    expect(isFullPostcode(value)).toBe(false)
  })
})

describe('#isNorthernIrelandPostcode', () => {
  it.each(['BT1 5GS', 'bt28 2sa'])('accepts %s', (value) => {
    expect(isNorthernIrelandPostcode(value)).toBe(true)
  })

  it.each(['SW1A 1AA', 'B1 1AA', ''])('refuses %s', (value) => {
    expect(isNorthernIrelandPostcode(value)).toBe(false)
  })
})

describe('#outwardCodeOf and #formatPostcode', () => {
  it('splits a normalised postcode before its three-character inward code', () => {
    expect([outwardCodeOf('BB44AA'), formatPostcode('BB44AA')]).toEqual([
      'BB4',
      'BB4 4AA'
    ])
  })
})

describe('#isOutwardCode', () => {
  it('accepts an outward code and refuses anything that could leave the folder', () => {
    expect([
      isOutwardCode('BB4'),
      isOutwardCode('..'),
      isOutwardCode('BB4/../A')
    ]).toEqual([true, false, false])
  })
})
