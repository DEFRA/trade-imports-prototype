import { describe, expect, it } from 'vitest'

const { dateOfText, isRealDate } = require('./real-date')

describe('the real date rule', () => {
  it('accepts a day, month and year that exist', () => {
    expect(isRealDate('27/3/2026')).toBe(true)
    expect(dateOfText(' 29/2/2028 ')).toEqual(new Date(2028, 1, 29))
  })

  it.each(['31/2/2026', '0/1/2026', '1/13/2026', '2026-03-27', 'tomorrow', ''])(
    'refuses %j',
    (text) => {
      expect(isRealDate(text)).toBe(false)
      expect(dateOfText(text)).toBeNull()
    }
  )
})
