const { linkAddressOf } = require('./page-links')
const { REFERENCE_QUERY_NAME } = require('./page-subject')

/**
 * The status of a notification within its type: its words, with its tag
 * classes, or draft when it is a draft not being amended.
 *
 * @param {object} notification a listed notification
 * @param {object} words the journey's dashboard words
 * @returns {{ text: string, classes?: string, draft?: boolean }}
 */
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

const viewHrefOf = (ctx, { reference, isAmend }, words) =>
  isAmend
    ? linkAddressOf(ctx, words.card.resumeAmend, {
        query: { [REFERENCE_QUERY_NAME]: reference, resume: '1' }
      })
    : linkAddressOf(ctx, words.card.view, {
        query: { [REFERENCE_QUERY_NAME]: reference }
      })

const cardBuilderOf =
  (statusOf) =>
  (ctx, notification, words, { showsCategoryCaption = false } = {}) => ({
    ...notification,
    statusDisplay: statusOf(notification, words),
    viewHref: viewHrefOf(ctx, notification, words),
    ...(showsCategoryCaption && { caption: notification.categoryLabel })
  })

/**
 * The notification with its status within its type and its View address,
 * and its category as its caption when showsCategoryCaption is set.
 */
const notificationCardOf = cardBuilderOf(typeDashboardStatusOf)

/**
 * The notification with its status across types and its View address, and
 * its category as its caption when showsCategoryCaption is set.
 */
const crossTypeNotificationCardOf = cardBuilderOf(crossTypeStatusOf)

module.exports = {
  notificationCardOf,
  crossTypeNotificationCardOf,
  typeDashboardStatusOf
}
