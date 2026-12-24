const { CHED_REFERENCE_FORMAT } = require('../converted-heroku/draft-reference')
const {
  notificationPagesOf
} = require('../converted-heroku/notification-pages')
const { linkAddressOf } = require('../converted-heroku/page-links')
const {
  notificationContextHookOf
} = require('../converted-heroku/notification-context-hook')

const referenceFormat = CHED_REFERENCE_FORMAT

const { pages: notificationPages, isNotificationPage } = notificationPagesOf({
  dashboardAddressOf: (ctx) => linkAddressOf(ctx, 'Dashboard'),
  referenceFormat
})

module.exports = {
  ...notificationContextHookOf({ isNotificationPage, referenceFormat }),

  ...notificationPages
}
