const {
  CHED_REFERENCE_FORMAT,
  matchDraftReferenceToFormat
} = require('../converted-heroku/draft-reference')
const {
  notificationPagesOf
} = require('../converted-heroku/notification-pages')
const {
  findAddressPage,
  findAddressSelectPage
} = require('../converted-heroku/find-address')
const { linkAddressOf } = require('../converted-heroku/page-links')
const {
  applyNotificationModeToView
} = require('../converted-heroku/notification-mode')

const referenceFormat = CHED_REFERENCE_FORMAT

const { pages: notificationPages, isNotificationPage } = notificationPagesOf({
  dashboardAddressOf: (ctx) => linkAddressOf(ctx, 'Dashboard'),
  referenceFormat
})

module.exports = {
  context(ctx) {
    if (isNotificationPage(ctx)) {
      matchDraftReferenceToFormat(ctx.data, { format: referenceFormat })
      applyNotificationModeToView(ctx)
    }
  },

  ...notificationPages,
  'find-address': findAddressPage,
  'find-address-select': findAddressSelectPage
}
