const {
  matchDraftReferenceToFormat
} = require('../converted-heroku/draft-reference')
const { addressOfPage } = require('../converted-heroku/journey-pages')
const {
  REVIEW_OPTIONS,
  notificationPagesOf
} = require('../converted-heroku/notification-pages')
const {
  notificationTypeRadiosPageOf
} = require('../converted-heroku/notification-type')
const { addressBookAddPageOf } = require('../converted-heroku/address-book-add')
const {
  addressBookLookupPageOf
} = require('../converted-heroku/address-book-lookup')
const {
  addressBookViewPageOf
} = require('../converted-heroku/address-book-view')
const {
  findAddressPage,
  findAddressSelectPage
} = require('../converted-heroku/find-address')
const { deleteAddressPageOf } = require('../converted-heroku/delete-address')
const {
  listedNotificationRecordOf
} = require('../converted-heroku/dashboard-notifications')
const { addressBookPageOf } = require('../converted-heroku/address-book')
const { typeDashboardPageOf } = require('../converted-heroku/type-dashboard')
const {
  dashboardHomePage,
  notificationListPagesOf
} = require('../converted-heroku/notification-lists')
const {
  notificationActionPagesOf
} = require('../converted-heroku/notification-actions')
const {
  templatesPageOf,
  viewTemplatePageOf,
  createTemplatePageOf,
  deleteTemplatePageOf,
  discardTemplatePage,
  saveTemplatePage,
  useTemplatePageOf,
  changeTemplateSectionPageOf
} = require('../converted-heroku/templates')
const {
  applyNotificationModeToView
} = require('../converted-heroku/notification-mode')

const homeAddressOf = (ctx) => addressOfPage(ctx.journey, 'home')

const { pages: notificationPages, isNotificationPage } = notificationPagesOf({
  dashboardAddressOf: homeAddressOf,
  recordOf: (ctx, reference) =>
    listedNotificationRecordOf(ctx.data, ctx.page.content.text, reference)
})

const {
  deleteNotificationPage,
  amendNotificationPage,
  cancelAmendPage,
  copyAsNewPage,
  makeTemplatePage,
  cancelMakeTemplatePage
} = notificationActionPagesOf({
  unknownReferenceAddressOf: homeAddressOf,
  deletedNotificationAddressOf: homeAddressOf
})

const { dashboardActionsPage, dashboardChangesPage, dashboardInspectionPage } =
  notificationListPagesOf()

const typeDashboardPage = typeDashboardPageOf({
  showsSummary: true,
  showsBackLink: true
})

module.exports = {
  context(ctx) {
    if (isNotificationPage(ctx)) {
      matchDraftReferenceToFormat(ctx.data)
      applyNotificationModeToView(ctx)
    }
  },

  ...notificationPages,
  'notification-type': notificationTypeRadiosPageOf(),
  home: dashboardHomePage,
  'live-animals': typeDashboardPage,
  'germinal-products': typeDashboardPage,
  actions: dashboardActionsPage,
  changes: dashboardChangesPage,
  inspection: dashboardInspectionPage,
  'delete-notification': deleteNotificationPage,
  'amend-notification': amendNotificationPage,
  'cancel-amend': cancelAmendPage,
  'copy-as-new': copyAsNewPage,
  'make-template': makeTemplatePage,
  'cancel-make-template': cancelMakeTemplatePage,
  templates: templatesPageOf(),
  'view-template': viewTemplatePageOf(REVIEW_OPTIONS),
  'create-template': createTemplatePageOf(),
  'delete-template': deleteTemplatePageOf(),
  'discard-template': discardTemplatePage,
  'save-template': saveTemplatePage,
  'use-template': useTemplatePageOf(REVIEW_OPTIONS),
  'change-template-section': changeTemplateSectionPageOf(REVIEW_OPTIONS),
  'address-book': addressBookPageOf(),
  'address-book-add': addressBookAddPageOf({ choosesCategory: true }),
  'find-address': findAddressPage,
  'find-address-select': findAddressSelectPage,
  'address-book-lookup': addressBookLookupPageOf({ changesUses: true }),
  'address-book-view': addressBookViewPageOf({ showsUses: true }),
  'delete-address': deleteAddressPageOf({ summarisesAddress: true })
}
