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

module.exports = { dateOfText, dayMonthNameYear, isRealDate }
