const realData = require('./real-data')
const { dateOfDigitsOrWordsText } = require('./real-date')

const MEANS_OF_TRANSPORT_THROUGH_TRANSIT_COUNTRIES = ['Rail', 'Road']

const pickerDateOf = (date) =>
  `${date.getDate()}/${date.getMonth() + 1}/${date.getFullYear()}`

/**
 * Stores whether the means of transport passes through transit countries, and
 * clears the transit countries when it does not.
 */
function storeNeedForTransitCountries(data) {
  data.needsTransitCountries =
    MEANS_OF_TRANSPORT_THROUGH_TRANSIT_COUNTRIES.includes(data.meansOfTransport)
  if (!data.needsTransitCountries) {
    data.transitCountries = null
  }
}

function arrivalDateBounds(today) {
  const startOfToday = new Date(
    today.getFullYear(),
    today.getMonth(),
    today.getDate()
  )
  const earliest = new Date(startOfToday)
  earliest.setDate(earliest.getDate() - 7)
  const latest = new Date(startOfToday)
  latest.setMonth(latest.getMonth() + 6)
  return { earliest, latest }
}

/**
 * The earliest and latest arrival dates the date picker offers, as day, month
 * and year: 7 days before today to 6 months after.
 */
function arrivalDatePickerBounds(now = new Date()) {
  const { earliest, latest } = arrivalDateBounds(now)
  return { minDate: pickerDateOf(earliest), maxDate: pickerDateOf(latest) }
}

/**
 * Whether the day, month and year text, in digits or with the month's name, is
 * a real date the arrival date picker offers.
 */
function isArrivalDateWithinPickerBounds(value, now = new Date()) {
  const date = dateOfDigitsOrWordsText(value)
  const { earliest, latest } = arrivalDateBounds(now)
  return date !== null && date >= earliest && date <= latest
}

/**
 * The ports of entry as the arrival page lists them: name, a dash and code.
 */
const portOfEntryLabels = () =>
  realData.portsOfEntry().map(({ name, code }) => `${name} - ${code}`)

/**
 * Whether the text names a port of entry, as the arrival page lists it or by
 * its name alone, in any case.
 */
function isListedPortOfEntry(value) {
  const text = String(value ?? '')
    .trim()
    .toLowerCase()
  const listedNames = realData.portsOfEntry().map(({ name }) => name)
  return [...portOfEntryLabels(), ...listedNames].some(
    (listed) => listed.toLowerCase() === text
  )
}

module.exports = {
  storeNeedForTransitCountries,
  arrivalDatePickerBounds,
  isArrivalDateWithinPickerBounds,
  isListedPortOfEntry,
  portOfEntryLabels
}
