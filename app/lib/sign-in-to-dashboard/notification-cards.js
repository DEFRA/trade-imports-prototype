const { isGerminalCategory } = require('./categories')
const { linkAddressOf } = require('../converted-heroku/page-links')
const { REFERENCE_QUERY_NAME } = require('./notification-actions')

function typeDashboardStatusOf(notification, words) {
  const { reviewVariant, isAmend } = notification
  if (['submitted', 'action-required'].includes(reviewVariant)) {
    return { text: words.status.submitted }
  }
  if (reviewVariant === 'submission-complete') {
    return { text: words.status.typeDashboardPast, classes: 'govuk-tag--green' }
  }
  return isAmend
    ? { text: words.status.amend, classes: 'govuk-tag--yellow' }
    : { text: words.status.draft, draft: true }
}

function crossTypeStatusOf(notification, words) {
  const { reviewVariant } = notification
  if (reviewVariant === 'action-required') {
    return { text: words.status.actionRequired, classes: 'govuk-tag--red' }
  }
  if (reviewVariant === 'submission-complete') {
    return {
      text: words.status.crossTypeCompleted,
      classes: 'govuk-tag--green'
    }
  }
  return typeDashboardStatusOf(notification, words)
}

const quantityLabelOf = (notification, words) =>
  isGerminalCategory(notification.categoryLabel)
    ? words.germinalQuantity
    : notification.quantityLabel

const cardBuilderOf = (statusOf) => (ctx, notification, words) => ({
  ...notification,
  quantityLabel: quantityLabelOf(notification, words),
  statusDisplay: statusOf(notification, words),
  viewHref: linkAddressOf(ctx, words.card.view, {
    query: { [REFERENCE_QUERY_NAME]: notification.reference }
  })
})

/**
 * The notification with the status a type dashboard shows and the address
 * its View link opens, taken from the View link of ctx.page.
 */
const notificationCardOf = cardBuilderOf(typeDashboardStatusOf)

/**
 * The notification with the status the cross-type lists show and the address
 * its View link opens, taken from the View link of ctx.page.
 */
const crossTypeNotificationCardOf = cardBuilderOf(crossTypeStatusOf)

module.exports = { notificationCardOf, crossTypeNotificationCardOf }
