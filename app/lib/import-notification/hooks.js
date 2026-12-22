const { ensureDraftReference } = require('../converted-heroku/draft-reference')
const {
  REVIEW_OPTIONS,
  notificationPagesOf,
  followingNotificationModeOnEachPage
} = require('../converted-heroku/notification-pages')
const { addressBookPageOf } = require('../converted-heroku/address-book')
const { addressBookAddPageOf } = require('../converted-heroku/address-book-add')
const {
  addressBookLookupPageOf
} = require('../converted-heroku/address-book-lookup')
const {
  addressBookViewPageOf
} = require('../converted-heroku/address-book-view')
const { deleteAddressPageOf } = require('../converted-heroku/delete-address')
const {
  findAddressPage,
  findAddressSelectPage
} = require('../converted-heroku/find-address')
const {
  listedNotificationRecordOf
} = require('../converted-heroku/dashboard-notifications')
const {
  dashboardSectionsPage,
  dashboardActionsPage,
  dashboardChangesPage,
  dashboardInspectionPage
} = require('../converted-heroku/notification-lists')
const {
  notificationActionPagesOf
} = require('../converted-heroku/notification-actions')
const {
  templatesPageOf,
  viewTemplatePageOf,
  createTemplatePage,
  deleteTemplatePage,
  discardTemplatePage,
  saveTemplatePage,
  useTemplatePageOf,
  changeTemplateSectionPageOf
} = require('../converted-heroku/templates')
const { linkAddressOf } = require('../converted-heroku/page-links')
const {
  applyCancelAmendAddress,
  applyFormActions
} = require('../converted-heroku/notification-mode')
const { typeDashboardPageOf } = require('../converted-heroku/type-dashboard')
const {
  changeTransporterPage,
  deleteTransporterPage
} = require('./manage-transporter')
const { transporterTypePage } = require('./transporter-type')
const { transporterShortcutPage } = require('./transporter-shortcut')
const {
  applyTransporterTypeFlowChoice
} = require('../converted-heroku/transporter')

const dashboardAddressOf = (ctx) => linkAddressOf(ctx, 'Dashboard')

const { pages: notificationPages, isNotificationPage } = notificationPagesOf({
  dashboardAddressOf,
  recordOf: (ctx, reference) =>
    listedNotificationRecordOf(ctx.data, ctx.page.content.text, reference),
  offersTransporterTypeFlow: true
})

const transporterTypeFlowPages = followingNotificationModeOnEachPage({
  'transporter-type': transporterTypePage,
  'change-transporter': changeTransporterPage,
  'delete-transporter': deleteTransporterPage
})

const isTransporterTypeFlowPage = (ctx) =>
  Object.hasOwn(transporterTypeFlowPages, ctx.page.id)

const {
  deleteNotificationPage,
  amendNotificationPage,
  cancelAmendPage,
  copyAsNewPage,
  makeTemplatePage,
  cancelMakeTemplatePage
} = notificationActionPagesOf({
  unknownReferenceAddressOf: dashboardAddressOf,
  deletedNotificationAddressOf: dashboardAddressOf
})

const switchingTransporterTypeFlow = (page) => ({
  ...page,
  load(ctx) {
    applyTransporterTypeFlowChoice(ctx)
    return page.load?.(ctx)
  }
})

const typeDashboardPage = switchingTransporterTypeFlow(
  typeDashboardPageOf({ showsBackLink: true })
)

module.exports = {
  context(ctx) {
    if (isNotificationPage(ctx) || isTransporterTypeFlowPage(ctx)) {
      ensureDraftReference(ctx.data)
      applyCancelAmendAddress(ctx)
      applyFormActions(ctx)
    }
  },

  ...notificationPages,
  ...transporterTypeFlowPages,
  home: switchingTransporterTypeFlow(dashboardSectionsPage),
  'transporter-shortcut': transporterShortcutPage,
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
  'create-template': createTemplatePage,
  'delete-template': deleteTemplatePage,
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
