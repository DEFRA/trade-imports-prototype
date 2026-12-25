const {
  SUBMITTED_QUERY_NAME,
  listedNotifications
} = require('./dashboard-notifications')
const {
  pageOfNotifications,
  resultsTextOf,
  sortItemsOf
} = require('./notification-lists')
const { addressWithQuery } = require('./page-links')
const { filled } = require('./filled-text')
const { addressOfPage } = require('./journey-pages')
const { queryValueOf } = require('./posted-values')

const viewHrefOf = (notification, reviewAddress) => {
  if (!notification.id) {
    console.warn('Notification has no id, its View link goes nowhere', {
      reference: notification.reference
    })
    return '#'
  }
  return addressWithQuery(reviewAddress, {
    [SUBMITTED_QUERY_NAME]: notification.id
  })
}

/**
 * The hooks of the first notification design's dashboard: the page of the
 * notifications the first notification listing gives that the query asks
 * for, each with a View link that opens the journey's review of it, with the
 * results text, the pagination and the sort items.
 */
const firstNotificationDashboardPage = {
  get(ctx, model) {
    const { data, journey, page, query } = ctx
    const words = page.content.text
    const reviewAddress = addressOfPage(journey, 'review-notification')
    const notifications = listedNotifications(data, words, {
      listing: 'first-notification'
    })
    const { shown, start, pagination } = pageOfNotifications(notifications, {
      query,
      words: words.pagination,
      address: page.path,
      keptQuery: {}
    })
    Object.assign(model, {
      notifications: shown.map((notification) => ({
        ...notification,
        label: filled(words.card.label, { reference: notification.reference }),
        viewHref: viewHrefOf(notification, reviewAddress)
      })),
      resultsText: resultsTextOf(
        { start, shownCount: shown.length, total: notifications.length },
        words
      ),
      pagination,
      sortItems: sortItemsOf(queryValueOf(query, 'sort'))
    })
  }
}

module.exports = { firstNotificationDashboardPage }
