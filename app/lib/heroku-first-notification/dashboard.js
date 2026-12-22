const { readHerokuOnlyData } = require('../converted-heroku/heroku-only-data')
const {
  SUBMITTED_QUERY_NAME,
  dashboardListingOf
} = require('./dashboard-notifications')
const { addressWithQuery } = require('../converted-heroku/page-links')
const { filled } = require('../converted-heroku/filled-text')
const { addressOfPage } = require('../converted-heroku/journey-pages')
const { trimmed } = require('../converted-heroku/posted-values')

const sortItemsOf = (query) =>
  readHerokuOnlyData('dashboard-notifications').sortItems.map((item) => ({
    ...item,
    selected: item.value === trimmed(query.sort)
  }))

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

const dashboardPage = {
  get(ctx, model) {
    const { data, journey, page, query } = ctx
    const words = page.content.text
    const reviewAddress = addressOfPage(journey, 'review-notification')
    const listing = dashboardListingOf({
      data,
      query,
      words,
      address: page.path
    })
    Object.assign(model, {
      notifications: listing.notifications.map((notification) => ({
        ...notification,
        label: filled(words.card.label, { reference: notification.reference }),
        viewHref: viewHrefOf(notification, reviewAddress)
      })),
      resultsText: listing.resultsText,
      pagination: listing.pagination,
      sortItems: sortItemsOf(query)
    })
  }
}

module.exports = { dashboardPage }
