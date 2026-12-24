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
const {
  listedNotificationRecordOf
} = require('../converted-heroku/dashboard-notifications')
const { typeDashboardPageOf } = require('../converted-heroku/type-dashboard')
const {
  notificationListPagesOf
} = require('../converted-heroku/notification-lists')
const {
  notificationActionPagesOf
} = require('../converted-heroku/notification-actions')

const referenceFormat = CHED_REFERENCE_FORMAT

const confirmsCancelAmendOnItsOwnPage = true

const dashboardAddressOf = (ctx) => linkAddressOf(ctx, 'Dashboard')

const { pages: notificationPages, isNotificationPage } = notificationPagesOf({
  dashboardAddressOf,
  recordOf: (ctx, reference) =>
    listedNotificationRecordOf(ctx.data, ctx.page.content.text, reference, {
      referenceFormat
    }),
  referenceFormat
})

const {
  deleteNotificationPage,
  amendNotificationPage,
  cancelAmendPage,
  copyAsNewPage
} = notificationActionPagesOf({
  unknownReferenceAddressOf: dashboardAddressOf,
  deletedNotificationAddressOf: dashboardAddressOf,
  referenceFormat,
  confirmsCancelAmendOnItsOwnPage
})

const { dashboardActionsPage, dashboardChangesPage, dashboardInspectionPage } =
  notificationListPagesOf({ referenceFormat, showsCategoryCaption: true })

const typeDashboardPage = typeDashboardPageOf({
  searches: true,
  showsCategoryCaption: true,
  referenceFormat
})

module.exports = {
  context(ctx) {
    if (isNotificationPage(ctx)) {
      matchDraftReferenceToFormat(ctx.data, { format: referenceFormat })
      applyNotificationModeToView(ctx, { confirmsCancelAmendOnItsOwnPage })
    }
  },

  ...notificationPages,
  'live-animals': typeDashboardPage,
  'germinal-products': typeDashboardPage,
  actions: dashboardActionsPage,
  changes: dashboardChangesPage,
  inspection: dashboardInspectionPage,
  'delete-notification': deleteNotificationPage,
  'amend-notification': amendNotificationPage,
  'cancel-amend': cancelAmendPage,
  'copy-as-new': copyAsNewPage,
  'find-address': findAddressPage,
  'find-address-select': findAddressSelectPage
}
