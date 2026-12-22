const { readHerokuOnlyData } = require('../converted-heroku/heroku-only-data')
const { filled } = require('../converted-heroku/filled-text')
const {
  isWholeNumberOfAtLeastOne
} = require('../converted-heroku/posted-values')

const SUBMITTED_QUERY_NAME = 'submitted'

const isLiveAnimalsInProgressExample = ({ reviewVariant, categoryLabel }) =>
  categoryLabel === 'Live animals' &&
  ['submitted', 'action-required'].includes(reviewVariant)

const inProgressNotificationsOf = (data) => [
  ...(data.submittedNotifications ?? []),
  ...readHerokuOnlyData('dashboard-notifications').notifications.filter(
    isLiveAnimalsInProgressExample
  )
]

const pageNumberOf = (query, totalPages) =>
  isWholeNumberOfAtLeastOne(query.page)
    ? Math.min(Number(query.page), totalPages)
    : 1

const resultsTextOf = ({ start, end, total }, words) =>
  total === 0
    ? words.results.none
    : filled(words.results.some, { start, end, total })

function paginationOf({ currentPage, totalPages, address }, words) {
  if (totalPages <= 1) {
    return { items: null, previous: null, next: null }
  }
  const hrefOf = (pageNumber) => `${address}?page=${pageNumber}`
  return {
    items: Array.from({ length: totalPages }, (_, index) => ({
      number: String(index + 1),
      href: hrefOf(index + 1),
      current: index + 1 === currentPage
    })),
    previous:
      currentPage > 1
        ? { href: hrefOf(currentPage - 1), text: words.pagination.previous }
        : null,
    next:
      currentPage < totalPages
        ? { href: hrefOf(currentPage + 1), text: words.pagination.next }
        : null
  }
}

/**
 * The notifications the dashboard lists on the page the query asks for: the
 * session's submitted notifications as stored, then the example notifications
 * that are submitted or need action, with the results text and the
 * pagination linking to the dashboard at its address.
 */
function dashboardListingOf({ data, query, words, address }) {
  const notifications = inProgressNotificationsOf(data)
  const pageSize = readHerokuOnlyData('dashboard-notifications').pageSize
  const totalPages = Math.max(1, Math.ceil(notifications.length / pageSize))
  const currentPage = pageNumberOf(query, totalPages)
  const startIndex = (currentPage - 1) * pageSize
  const endIndex = Math.min(startIndex + pageSize, notifications.length)
  return {
    notifications: notifications.slice(startIndex, endIndex),
    resultsText: resultsTextOf(
      { start: startIndex + 1, end: endIndex, total: notifications.length },
      words
    ),
    pagination: paginationOf({ currentPage, totalPages, address }, words)
  }
}

/**
 * The session's submitted notification the submitted id names, as the review
 * reads a record: its reference, the submitted variant and the answers it was
 * submitted with. Undefined when no submitted notification has the id.
 */
function submittedNotificationRecordOf(data, submittedId) {
  const notification = (data.submittedNotifications ?? []).find(
    ({ id }) => id === submittedId
  )
  return (
    notification && {
      reference: notification.reference,
      variant: 'submitted',
      answers: notification.snapshot
    }
  )
}

module.exports = {
  SUBMITTED_QUERY_NAME,
  dashboardListingOf,
  submittedNotificationRecordOf
}
