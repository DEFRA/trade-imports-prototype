const { trimmed } = require('./posted-values')

/**
 * The date a day, month and year text such as 27/3/2026 names, or null when
 * the text is not a real calendar date.
 */
function dateOfText(value) {
  const match = trimmed(value).match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/)
  if (!match) {
    return null
  }
  const [day, month, year] = match.slice(1).map(Number)
  const date = new Date(year, month - 1, day)
  const fieldsMatchDate =
    date.getFullYear() === year &&
    date.getMonth() === month - 1 &&
    date.getDate() === day
  return fieldsMatchDate ? date : null
}

/**
 * The date a day, month and year text names, written as digits such as
 * 27/3/2026 or with the month's name such as 27 March 2026, or null when the
 * text is not a real calendar date.
 */
function dateOfDigitsOrWordsText(value) {
  const monthNames = [
    'january',
    'february',
    'march',
    'april',
    'may',
    'june',
    'july',
    'august',
    'september',
    'october',
    'november',
    'december'
  ]
  const words = trimmed(value).match(/^(\d{1,2}) ([A-Za-z]+) (\d{4})$/)
  const monthIndex = words ? monthNames.indexOf(words[2].toLowerCase()) : -1
  return monthIndex === -1
    ? dateOfText(value)
    : dateOfText(`${words[1]}/${monthIndex + 1}/${words[3]}`)
}

/**
 * Whether the day, month and year text names a real calendar date.
 */
const isRealDate = (value) => dateOfText(value) !== null

/**
 * A date as day, month name and year, such as 4 May 2026.
 */
const dayMonthNameYear = (date) =>
  date.toLocaleDateString('en-GB', {
    day: 'numeric',
    month: 'long',
    year: 'numeric'
  })

/**
 * A date as two-digit day, two-digit month and year, such as 04/05/2026.
 */
const slashedDateOf = (date) =>
  [date.getDate(), date.getMonth() + 1]
    .map((part) => String(part).padStart(2, '0'))
    .concat(date.getFullYear())
    .join('/')

module.exports = {
  dateOfDigitsOrWordsText,
  dateOfText,
  dayMonthNameYear,
  isRealDate,
  slashedDateOf
}
