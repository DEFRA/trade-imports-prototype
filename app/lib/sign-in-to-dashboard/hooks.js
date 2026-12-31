const { mockSignIn } = require('../mock-sign-in')
const {
  CHOOSE_PAGE_IDS,
  applyChosenImportType,
  changeImportTypeLinkOf,
  choosePage,
  chooseModel,
  chosenImportTypeOf,
  dashboardPathOf,
  placeholderDashboardPage,
  typeDashboardPageIdOf
} = require('./import-type')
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
const {
  serviceUpdatesPage,
  startPage,
  applyServiceUpdates
} = require('./service-updates')
const { applyHeaderItems } = require('./header')
const { importTypeDashboardPage } = require('./dashboard')

const HOME_PAGE_ID = 'dashboard-home'

const homeAddressOf = (ctx) => addressOfPage(ctx.journey, HOME_PAGE_ID)

function addressAfterDeleting(ctx, notification) {
  const typeDashboardPageId = typeDashboardPageIdOf(notification.categoryLabel)
  if (!typeDashboardPageId) {
    console.warn(
      'No type dashboard for the deleted notification, returning to the home',
      {
        journeyId: ctx.journey.id,
        pageId: ctx.page.id,
        reference: notification.reference,
        categoryLabel: notification.categoryLabel
      }
    )
    return homeAddressOf(ctx)
  }
  return addressOfPage(ctx.journey, typeDashboardPageId)
}

const { pages: notificationPages, isNotificationPage } = notificationPagesOf({
  dashboardAddressOf: (ctx) => dashboardPathOf(ctx.res, ctx.page.id),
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
  deletedNotificationAddressOf: addressAfterDeleting
})

const { dashboardActionsPage, dashboardChangesPage, dashboardInspectionPage } =
  notificationListPagesOf()

const importTypeOptions = { chosenImportTypeOf, changeImportTypeLinkOf }

const hooks = {
  ...mockSignIn({
    registersDefraAccount: true,
    clears: ['signInMethod'],
    signOutTo: 'start'
  }),

  context(ctx) {
    if (isNotificationPage(ctx)) {
      matchDraftReferenceToFormat(ctx.data)
      applyNotificationModeToView(ctx)
    }
    applyChosenImportType(ctx.req, ctx.res)
    applyServiceUpdates(ctx.req, ctx.res)
    applyHeaderItems(ctx.journey, ctx.res, ctx.page.content.text.header)
  },

  ...notificationPages,
  'notification-type': notificationTypeRadiosPageOf(),
  start: startPage,
  'service-updates': serviceUpdatesPage,
  templates: templatesPageOf(importTypeOptions),
  'view-template': viewTemplatePageOf(REVIEW_OPTIONS),
  'create-template': createTemplatePageOf({ chosenImportTypeOf }),
  'delete-template': deleteTemplatePageOf(),
  'discard-template': discardTemplatePage,
  'save-template': saveTemplatePage,
  'use-template': useTemplatePageOf(REVIEW_OPTIONS),
  'change-template-section': changeTemplateSectionPageOf(REVIEW_OPTIONS),
  'address-book': addressBookPageOf(importTypeOptions),
  'address-book-add': addressBookAddPageOf({ choosesCategory: true }),
  'find-address': findAddressPage,
  'find-address-select': findAddressSelectPage,
  'address-book-lookup': addressBookLookupPageOf({ changesUses: true }),
  'address-book-view': addressBookViewPageOf({ showsUses: true }),
  'delete-address': deleteAddressPageOf({ summarisesAddress: true }),
  [HOME_PAGE_ID]: dashboardHomePage,
  'dashboard-actions': dashboardActionsPage,
  'dashboard-changes': dashboardChangesPage,
  'dashboard-inspection': dashboardInspectionPage,
  'delete-notification': deleteNotificationPage,
  'amend-notification': amendNotificationPage,
  'cancel-amend': cancelAmendPage,
  'copy-as-new': copyAsNewPage,
  'make-template': makeTemplatePage,
  'cancel-make-template': cancelMakeTemplatePage,
  'live-animals': importTypeDashboardPage,
  'germinal-products': importTypeDashboardPage,
  'marine-fish': placeholderDashboardPage('marine-fish'),
  'high-risk-plants': placeholderDashboardPage('high-risk-plants')
}

CHOOSE_PAGE_IDS.forEach((pageId) => {
  hooks[pageId] = pageId === 'choose' ? choosePage : { get: chooseModel }
})

module.exports = hooks
