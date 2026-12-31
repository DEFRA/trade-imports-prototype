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
const { declaredDashboardAddressOf } = require('../converted-heroku/page-links')
const {
  notificationContextHookOf
} = require('../converted-heroku/notification-context-hook')
const { typeDashboardPageOf } = require('../converted-heroku/type-dashboard')
const {
  changeTransporterPage,
  deleteTransporterPage
} = require('./manage-transporter')
const { transporterTypePage } = require('./transporter-type')
const { transporterShortcutPage } = require('./transporter-shortcut')
const { applyDesignChoices } = require('../converted-heroku/design-switches')
const {
  notificationTypeRadiosPageOf
} = require('../converted-heroku/notification-type')

const addressDesignOptions = { offersAddressDesigns: true }

const { pages: notificationPages, isNotificationPage } = notificationPagesOf({
  dashboardAddressOf: declaredDashboardAddressOf,
  recordOf: (ctx, reference) =>
    listedNotificationRecordOf(ctx.data, ctx.page.content.text, reference),
  offersTransporterTypeFlow: true,
  returnsTransportersToAddressBook: true,
  ...addressDesignOptions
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
  unknownReferenceAddressOf: declaredDashboardAddressOf,
  deletedNotificationAddressOf: declaredDashboardAddressOf
})

const { dashboardActionsPage, dashboardChangesPage, dashboardInspectionPage } =
  notificationListPagesOf()

const switchingDesigns = (page) => ({
  ...page,
  load(ctx) {
    applyDesignChoices(ctx)
    return page.load?.(ctx)
  }
})

const designSwitchingPageIds = new Set([
  'home',
  'live-animals',
  'germinal-products',
  'transporter',
  'transporter-type',
  'change-transporter',
  'delete-transporter',
  'address-book',
  'address-book-add',
  'address-book-view',
  'roles-and-addresses',
  'consignment-address-select',
  'consignment-add-address'
])

function switchingDesignsOnTheirPages(pages) {
  return Object.fromEntries(
    Object.entries(pages).map(([pageId, page]) => [
      pageId,
      designSwitchingPageIds.has(pageId) ? switchingDesigns(page) : page
    ])
  )
}

const typeDashboardPage = typeDashboardPageOf({ showsBackLink: true })

module.exports = {
  designSwitchingPageIds,

  ...notificationContextHookOf({
    isNotificationPage: (ctx) =>
      isNotificationPage(ctx) || isTransporterTypeFlowPage(ctx)
  }),

  ...switchingDesignsOnTheirPages({
    ...notificationPages,
    'notification-type': notificationTypeRadiosPageOf(),
    ...transporterTypeFlowPages,
    home: dashboardSectionsPage,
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
    'create-template': createTemplatePageOf(),
    'delete-template': deleteTemplatePageOf(),
    'discard-template': discardTemplatePage,
    'save-template': saveTemplatePage,
    'use-template': useTemplatePageOf(REVIEW_OPTIONS),
    'change-template-section': changeTemplateSectionPageOf(REVIEW_OPTIONS),
    'address-book': addressBookPageOf(addressDesignOptions),
    'address-book-add': addressBookAddPageOf({
      choosesCategory: true,
      returnsTransportersToAddressBook: true,
      ...addressDesignOptions
    }),
    'find-address': findAddressPage,
    'find-address-select': findAddressSelectPage,
    'address-book-lookup': addressBookLookupPageOf({
      changesUses: true,
      ...addressDesignOptions
    }),
    'address-book-view': addressBookViewPageOf({
      showsUses: true,
      ...addressDesignOptions
    }),
    'delete-address': deleteAddressPageOf({
      summarisesAddress: true,
      ...addressDesignOptions
    })
  })
}
