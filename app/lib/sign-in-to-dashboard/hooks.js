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
const {
  uploadDocumentsPageOf
} = require('../converted-heroku/upload-documents')
const { deleteDocumentPage } = require('../converted-heroku/delete-document')
const {
  rolesAndAddressesPageOf
} = require('../converted-heroku/roles-and-addresses')
const {
  reviewNotificationPageOf
} = require('../converted-heroku/review-notification')
const { declarationPageOf } = require('../converted-heroku/declaration')
const {
  notificationSubmittedPageOf
} = require('../converted-heroku/notification-submitted')
const {
  notificationHubPageOf
} = require('../converted-heroku/notification-hub')
const { cphNumberPageOf } = require('../converted-heroku/cph-number')
const {
  permanentAddressAnimalsPageOf
} = require('../converted-heroku/permanent-address-animals')
const {
  consignmentAddressSelectPageOf
} = require('../converted-heroku/consignment-address-select')
const {
  consignmentAddAddressPage
} = require('../converted-heroku/consignment-add-address')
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
const { linkAddressOf } = require('../converted-heroku/page-links')
const { SECTION_QUERY_NAME } = require('../converted-heroku/picker-address')
const { notificationTypePage } = require('./notification-type')
const { exampleRecordOf } = require('./notification-examples')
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
  viewTemplatePageOf,
  createTemplatePage,
  deleteTemplatePage,
  discardTemplatePage
} = require('./templates')

const dashboardAddressOf = (ctx) => dashboardPathOf(ctx.res, ctx.page.id)

const exampleReviewRecordOf = (ctx, reference) =>
  exampleRecordOf(ctx.data, ctx.page.content.text.dashboard, reference)

const identificationOptions = {
  speciesWithCommonName: true,
  identificationByFieldSet: true
}

const reviewOptions = {
  asksForContactAddress: false,
  layout: 'by-commodity',
  identificationOptions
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
  }),
  'upload-documents': uploadDocumentsPageOf({ confirmsRemoval: true }),
  'delete-document': deleteDocumentPage,
  'roles-and-addresses': rolesAndAddressesPageOf({
    asksForContactAddress: false,
    offersRemove: true,
    identificationOptions
  }),
  'review-notification': reviewNotificationPageOf({
    ...reviewOptions,
    offersDelete: true,
    recordOf: exampleReviewRecordOf,
    dashboardAddressOf
  }),
  declaration: declarationPageOf({ identificationOptions }),
  'notification-submitted': notificationSubmittedPageOf({
    dashboardAddressOf,
    startNotificationAddressOf: (ctx) =>
      linkAddressOf(ctx, ctx.page.content.text.amend.newNotification),
    showsStayOnlyForLiveAnimals: true,
    identificationOptions
  }),
  'notification-hub': notificationHubPageOf({
    dashboardAddressOf,
    asksForContactAddress: false,
    identificationOptions
  }),
  'consignment-address-select': consignmentAddressSelectPageOf({
    addsThroughSectionPages: true,
    addButtonBesideHeading: true,
    offersSaveAndReturn: true
  }),
  'consignment-add-address': consignmentAddAddressPage,
  'cph-number': cphNumberPageOf({ offersSaveAndReturn: true }),
  'permanent-address-animals': permanentAddressAnimalsPageOf({
    speciesWithCommonName: identificationOptions.speciesWithCommonName
  })
}

function isNotificationPage(ctx) {
  const findAddressPageIds = ['find-address', 'find-address-select']
  return (
    Object.hasOwn(notificationPages, ctx.page.id) ||
    (findAddressPageIds.includes(ctx.page.id) &&
      Boolean(ctx.query[SECTION_QUERY_NAME]))
  )
}

const hooks = {
  ...mockSignIn({
    registersDefraAccount: true,
    clears: ['signInMethod'],
    signOutTo: 'start'
  }),

  context(ctx) {
    if (isNotificationPage(ctx)) {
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
  'view-template': viewTemplatePageOf(reviewOptions),
  'create-template': createTemplatePage,
  'delete-template': deleteTemplatePage,
  'discard-template': discardTemplatePage,
  'address-book': addressBookPage,
  'address-book-add': addressBookAddPageOf({ choosesCategory: true }),
  'find-address': findAddressPage,
  'find-address-select': findAddressSelectPage,
  'address-book-lookup': addressBookLookupPageOf({ changesUses: true }),
  'address-book-view': addressBookViewPageOf({ showsUses: true }),
  'delete-address': deleteAddressPageOf({ summarisesAddress: true }),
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
