const { isGerminalNotificationType } = require('./notification-types')
const { linkAddressOf } = require('./page-links')
const { REFERENCE_QUERY_NAME } = require('./page-subject')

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
  isGerminalNotificationType(notification.categoryLabel)
    ? words.germinalQuantity
    : notification.quantityLabel

const viewHrefOf = (ctx, { reference, isAmend }, words) =>
  isAmend
    ? linkAddressOf(ctx, words.card.resumeAmend, {
        query: { [REFERENCE_QUERY_NAME]: reference, resume: '1' }
      })
    : linkAddressOf(ctx, words.card.view, {
        query: { [REFERENCE_QUERY_NAME]: reference }
      })

const cardBuilderOf = (statusOf) => (ctx, notification, words) => ({
  ...notification,
  quantityLabel: quantityLabelOf(notification, words),
  statusDisplay: statusOf(notification, words),
  viewHref: viewHrefOf(ctx, notification, words)
})

/**
 * The notification with its status within its type and its View address.
 */
const notificationCardOf = cardBuilderOf(typeDashboardStatusOf)

/**
 * The notification with its status across types and its View address.
 */
const crossTypeNotificationCardOf = cardBuilderOf(crossTypeStatusOf)

module.exports = { notificationCardOf, crossTypeNotificationCardOf }
