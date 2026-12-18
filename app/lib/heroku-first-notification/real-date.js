const { trimmed } = require('../converted-heroku/posted-values')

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

module.exports = { dateOfText, isRealDate }
