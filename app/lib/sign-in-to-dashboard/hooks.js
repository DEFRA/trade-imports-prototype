const { mockSignIn } = require('../mock-sign-in')
const {
  CHOOSE_PAGE_IDS,
  applyChosenImportType,
  choosePage,
  chooseModel,
  dashboardPathOf,
  placeholderDashboardPage
} = require('./import-type')
const { originPage } = require('../converted-heroku/origin')
const {
  whatAreYouImportingPageOf
} = require('../converted-heroku/what-are-you-importing')
const { reasonForImportPage } = require('../converted-heroku/reason-for-import')
const {
  consignmentDetailsPageOf
} = require('../converted-heroku/consignment-details')
const {
  animalIdentificationDetailsPageOf
} = require('../converted-heroku/animal-identification-details')
const {
  additionalAnimalDetailsPage
} = require('../converted-heroku/additional-animal-details')
const { arrivalDetailsPage } = require('../converted-heroku/arrival-details')
const {
  transitCountriesPage
} = require('../converted-heroku/transit-countries')
const { transporterPageOf } = require('../converted-heroku/transporter')
const {
  transporterAddPage,
  transporterAddPrivatePageOf,
  transporterAddCommercialPageOf
} = require('../converted-heroku/transporter-add')
const { ensureDraftReference } = require('../converted-heroku/draft-reference')
const { notificationTypePage } = require('./notification-type')
const { grossWeightPage } = require('./gross-weight')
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

const dashboardAddressOf = (ctx) => dashboardPathOf(ctx.res, ctx.page.id)

const identificationOptions = {
  speciesWithCommonName: true,
  identificationByFieldSet: true
}

const notificationPages = {
  'notification-type': notificationTypePage,
  'origin-of-the-import': originPage,
  'what-are-you-importing': whatAreYouImportingPageOf({
    ...identificationOptions,
    withAddedLiveRows: true
  }),
  'reason-for-import': reasonForImportPage,
  'consignment-details': consignmentDetailsPageOf(identificationOptions),
  'consignment-gross-weight': grossWeightPage,
  'animal-identification-details': animalIdentificationDetailsPageOf(
    identificationOptions
  ),
  'additional-animal-details': additionalAnimalDetailsPage,
  'arrival-details': arrivalDetailsPage,
  'transit-countries': transitCountriesPage,
  transporter: transporterPageOf({
    showsChosenTransporterSummary: true,
    addButtonBesideSearch: true,
    guidanceNeedsChosenLiveAnimals: true
  }),
  'transporter-add': transporterAddPage,
  'transporter-add-private': transporterAddPrivatePageOf({
    dashboardAddressOf,
    addressLookup: true
  }),
  'transporter-add-commercial': transporterAddCommercialPageOf({
    dashboardAddressOf,
    addressLookup: true
  })
}

const hooks = {
  ...mockSignIn({
    registersDefraAccount: true,
    clears: ['signInMethod'],
    signOutTo: 'start'
  }),

  context(ctx) {
    if (Object.hasOwn(notificationPages, ctx.page.id)) {
      ensureDraftReference(ctx.data)
    }
    applyChosenImportType(ctx.req, ctx.res)
    applyServiceUpdates(ctx.req, ctx.res)
    applyHeaderItems(ctx.journey, ctx.res, ctx.page.content.text.header)
  },

  ...notificationPages,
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
