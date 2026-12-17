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

/**
 * The earliest and latest arrival dates the date picker offers, as day, month
 * and year: 7 days before today to 6 months after.
 */
function arrivalDatePickerBounds(now = new Date()) {
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate())
  const earliest = new Date(today)
  earliest.setDate(earliest.getDate() - 7)
  const latest = new Date(today)
  latest.setMonth(latest.getMonth() + 6)
  return { minDate: pickerDateOf(earliest), maxDate: pickerDateOf(latest) }
}

module.exports = { storeNeedForTransitCountries, arrivalDatePickerBounds }
