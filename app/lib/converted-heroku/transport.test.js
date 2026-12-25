import { afterEach, describe, expect, it, vi } from 'vitest'

const {
  arrivalDatePickerBounds,
  isArrivalDateWithinPickerBounds,
  isListedPortOfEntry
} = require('./transport')
const realData = require('./real-data')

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

describe('whether an arrival date is one the picker offers', () => {
  const today = new Date(2026, 11, 17)

  it('takes a date written in digits or with the month name, within the bounds', () => {
    expect(isArrivalDateWithinPickerBounds('31/12/2026', today)).toBe(true)
    expect(isArrivalDateWithinPickerBounds('31 December 2026', today)).toBe(
      true
    )
  })

  it('refuses a date outside the bounds, a month name it does not know and a date that is not real', () => {
    expect(isArrivalDateWithinPickerBounds('1 December 2026', today)).toBe(
      false
    )
    expect(isArrivalDateWithinPickerBounds('31 Decembre 2026', today)).toBe(
      false
    )
    expect(isArrivalDateWithinPickerBounds('31 February 2027', today)).toBe(
      false
    )
  })
})

describe('whether a port of entry is listed', () => {
  const [port] = realData.portsOfEntry()

  it('takes a port as the arrival page lists it, or by its name alone, in any case', () => {
    expect(isListedPortOfEntry(`${port.name} - ${port.code}`)).toBe(true)
    expect(isListedPortOfEntry(port.name.toUpperCase())).toBe(true)
  })

  it('refuses a name no port has, and nothing', () => {
    expect(isListedPortOfEntry(`${port.name} Docks`)).toBe(false)
    expect(isListedPortOfEntry(undefined)).toBe(false)
  })
})
