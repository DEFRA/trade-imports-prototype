import { describe, expect, it } from 'vitest'
import { longDate } from './dates'

describe('longDate', () => {
  it('writes an ISO date as the GOV.UK long date', () => {
    expect(longDate('2027-01-20')).toBe('20 January 2027')
  })
})
