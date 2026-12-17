import { afterEach, describe, expect, it, vi } from 'vitest'

const { arrivalDatePickerBounds } = require('./transport')

afterEach(() => vi.useRealTimers())

describe('the arrival date picker bounds', () => {
  it('run from 7 days before today to 6 months after, as day, month and year', () => {
    vi.useFakeTimers()
    vi.setSystemTime(new Date(2026, 11, 17, 15, 30))

    expect(arrivalDatePickerBounds()).toEqual({
      minDate: '10/12/2026',
      maxDate: '17/6/2027'
    })
  })

  it('set the earliest date back across a month and a year and the latest six months ahead', () => {
    expect(arrivalDatePickerBounds(new Date(2027, 0, 3))).toEqual({
      minDate: '27/12/2026',
      maxDate: '3/7/2027'
    })
  })
})
