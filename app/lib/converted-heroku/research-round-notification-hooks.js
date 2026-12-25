const { CHED_REFERENCE_FORMAT } = require('./draft-reference')
const { notificationPagesOf } = require('./notification-pages')
const { linkAddressOf } = require('./page-links')
const { notificationContextHookOf } = require('./notification-context-hook')
const { listedNotificationRecordOf } = require('./dashboard-notifications')
const { typeDashboardPageOf } = require('./type-dashboard')
const { notificationListPagesOf } = require('./notification-lists')
const { notificationActionPagesOf } = require('./notification-actions')

/**
 * A research round's notification hooks keyed by page id, in CHED references, with cancel amend on its own page and returns to the page's Dashboard link.
 * @param {object} [extraNotificationPageOptions] - more options for the notification pages
 * @returns {{ hooks: object, actionPages: object, referenceFormat: object }} the hooks keyed by page id, the action pages for a journey to declare any beyond them (such as make template), and the reference format they use
 */
const researchRoundNotificationHooksOf = (
  extraNotificationPageOptions = {}
) => {
  const referenceFormat = CHED_REFERENCE_FORMAT
  const confirmsCancelAmendOnItsOwnPage = true
  const dashboardAddressOf = (ctx) => linkAddressOf(ctx, 'Dashboard')

  const { pages: notificationPages, isNotificationPage } = notificationPagesOf({
    dashboardAddressOf,
    recordOf: (ctx, reference) =>
      listedNotificationRecordOf(ctx.data, ctx.page.content.text, reference, {
        referenceFormat
      }),
    referenceFormat,
    ...extraNotificationPageOptions
  })

  const actionPages = notificationActionPagesOf({
    unknownReferenceAddressOf: dashboardAddressOf,
    deletedNotificationAddressOf: dashboardAddressOf,
    referenceFormat,
    confirmsCancelAmendOnItsOwnPage
  })

  const {
    dashboardActionsPage,
    dashboardChangesPage,
    dashboardInspectionPage
  } = notificationListPagesOf({ referenceFormat, showsCategoryCaption: true })

  const typeDashboardPage = typeDashboardPageOf({
    searches: true,
    showsCategoryCaption: true,
    referenceFormat
  })

  const hooks = {
    ...notificationContextHookOf({
      isNotificationPage,
      referenceFormat,
      modeOptions: { confirmsCancelAmendOnItsOwnPage }
    }),

    ...notificationPages,
    'live-animals': typeDashboardPage,
    'germinal-products': typeDashboardPage,
    actions: dashboardActionsPage,
    changes: dashboardChangesPage,
    inspection: dashboardInspectionPage,
    'delete-notification': actionPages.deleteNotificationPage,
    'amend-notification': actionPages.amendNotificationPage,
    'cancel-amend': actionPages.cancelAmendPage,
    'copy-as-new': actionPages.copyAsNewPage
  }

  return { hooks, actionPages, referenceFormat }
}

module.exports = { researchRoundNotificationHooksOf }
