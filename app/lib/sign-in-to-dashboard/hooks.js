const { mockSignIn } = require('../mock-sign-in')
const {
  CHOOSE_PAGE_IDS,
  applyChosenImportType,
  choosePage,
  chooseModel,
  placeholderDashboardPage
} = require('./import-type')
const {
  serviceUpdatesPage,
  startPage,
  applyServiceUpdates
} = require('./service-updates')
const { applyHeaderItems } = require('./header')
const { typeDashboardPage } = require('./dashboard')
const { addressBookPage } = require('./address-book')
const {
  dashboardHomePage,
  dashboardActionsPage,
  dashboardChangesPage,
  dashboardInspectionPage
} = require('./notification-lists')
const {
  deleteNotificationPage,
  amendNotificationPage
} = require('./notification-actions')
const {
  templatesPage,
  viewTemplatePage,
  createTemplatePage,
  deleteTemplatePage,
  discardTemplatePage
} = require('./templates')

const hooks = {
  ...mockSignIn({
    registersDefraAccount: true,
    clears: ['signInMethod'],
    signOutTo: 'start'
  }),

  context(ctx) {
    applyChosenImportType(ctx.req, ctx.res)
    applyServiceUpdates(ctx.req, ctx.res)
    applyHeaderItems(ctx.journey, ctx.res, ctx.page.content.text.header)
  },

  start: startPage,
  'service-updates': serviceUpdatesPage,
  templates: templatesPage,
  'view-template': viewTemplatePage,
  'create-template': createTemplatePage,
  'delete-template': deleteTemplatePage,
  'discard-template': discardTemplatePage,
  'address-book': addressBookPage,
  'dashboard-home': dashboardHomePage,
  'dashboard-actions': dashboardActionsPage,
  'dashboard-changes': dashboardChangesPage,
  'dashboard-inspection': dashboardInspectionPage,
  'delete-notification': deleteNotificationPage,
  'amend-notification': amendNotificationPage,
  'live-animals': typeDashboardPage,
  'germinal-products': typeDashboardPage,
  'marine-fish': placeholderDashboardPage('marine-fish'),
  'high-risk-plants': placeholderDashboardPage('high-risk-plants')
}

CHOOSE_PAGE_IDS.forEach((pageId) => {
  hooks[pageId] = pageId === 'choose' ? choosePage : { get: chooseModel }
})

module.exports = hooks
