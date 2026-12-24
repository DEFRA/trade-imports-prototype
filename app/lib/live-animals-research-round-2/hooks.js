const {
  CHED_REFERENCE_FORMAT,
  matchDraftReferenceToFormat
} = require('../converted-heroku/draft-reference')
const {
  REVIEW_OPTIONS,
  notificationPagesOf
} = require('../converted-heroku/notification-pages')
const {
  findAddressPage,
  findAddressSelectPage
} = require('../converted-heroku/find-address')
const { addressBookPageOf } = require('../converted-heroku/address-book')
const { addressBookAddPageOf } = require('../converted-heroku/address-book-add')
const {
  addressBookLookupPageOf
} = require('../converted-heroku/address-book-lookup')
const {
  addressBookViewPageOf
} = require('../converted-heroku/address-book-view')
const { deleteAddressPageOf } = require('../converted-heroku/delete-address')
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

const referenceFormat = CHED_REFERENCE_FORMAT

const confirmsCancelAmendOnItsOwnPage = true

const dashboardAddressOf = (ctx) => linkAddressOf(ctx, 'Dashboard')

const liveAnimalsImportTypeOf = (ctx) => ({
  id: 'live-animals',
  name: ctx.page.content.text.notificationTypeNames['live-animals']
})

const { pages: notificationPages, isNotificationPage } = notificationPagesOf({
  dashboardAddressOf,
  recordOf: (ctx, reference) =>
    listedNotificationRecordOf(ctx.data, ctx.page.content.text, reference, {
      referenceFormat
    }),
  returnsTransportersToAddressBook: true,
  referenceFormat
})

const {
  deleteNotificationPage,
  amendNotificationPage,
  cancelAmendPage,
  copyAsNewPage,
  makeTemplatePage,
  cancelMakeTemplatePage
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

const templateOptions = { referenceFormat }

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
  'make-template': makeTemplatePage,
  'cancel-make-template': cancelMakeTemplatePage,
  templates: templatesPageOf(templateOptions),
  'create-template': createTemplatePageOf({
    chosenImportTypeOf: liveAnimalsImportTypeOf
  }),
  'view-template': viewTemplatePageOf(REVIEW_OPTIONS, templateOptions),
  'delete-template': deleteTemplatePageOf(templateOptions),
  'discard-template': discardTemplatePage,
  'save-template': saveTemplatePage,
  'use-template': useTemplatePageOf(REVIEW_OPTIONS, templateOptions),
  'change-template-section': changeTemplateSectionPageOf(
    REVIEW_OPTIONS,
    templateOptions
  ),
  'address-book': addressBookPageOf(),
  'address-book-add': addressBookAddPageOf({
    choosesCategory: true,
    returnsTransportersToAddressBook: true
  }),
  'address-book-lookup': addressBookLookupPageOf({ changesUses: true }),
  'address-book-view': addressBookViewPageOf({ showsUses: true }),
  'delete-address': deleteAddressPageOf({ summarisesAddress: true }),
  'find-address': findAddressPage,
  'find-address-select': findAddressSelectPage
}
