const { originPage } = require('./origin')
const { whatAreYouImportingPageOf } = require('./what-are-you-importing')
const { reasonForImportPage } = require('./reason-for-import')
const { consignmentDetailsPageOf } = require('./consignment-details')
const {
  animalIdentificationDetailsPageOf
} = require('./animal-identification-details')
const { additionalAnimalDetailsPage } = require('./additional-animal-details')
const { arrivalDetailsPage } = require('./arrival-details')
const { transitCountriesPage } = require('./transit-countries')
const { transporterPageOf } = require('./transporter')
const {
  transporterAddPage,
  transporterAddPrivatePageOf,
  transporterAddCommercialPageOf
} = require('./transporter-add')
const { uploadDocumentsPageOf } = require('./upload-documents')
const { deleteDocumentPage } = require('./delete-document')
const { rolesAndAddressesPageOf } = require('./roles-and-addresses')
const { reviewNotificationPageOf } = require('./review-notification')
const { declarationPageOf } = require('./declaration')
const { notificationSubmittedPageOf } = require('./notification-submitted')
const { notificationHubPageOf } = require('./notification-hub')
const { cphNumberPageOf } = require('./cph-number')
const { permanentAddressAnimalsPageOf } = require('./permanent-address-animals')
const {
  consignmentAddressSelectPageOf
} = require('./consignment-address-select')
const { consignmentAddAddressPage } = require('./consignment-add-address')
const { notificationTypePage } = require('./notification-type')
const { grossWeightPage } = require('./gross-weight')
const { linkAddressOf } = require('./page-links')
const { SECTION_QUERY_NAME } = require('./picker-address')

const IDENTIFICATION_OPTIONS = {
  speciesWithCommonName: true,
  identificationByFieldSet: true
}

const REVIEW_OPTIONS = {
  asksForContactAddress: false,
  layout: 'by-commodity',
  identificationOptions: IDENTIFICATION_OPTIONS
}

function notificationPageHooksOf({
  dashboardAddressOf,
  recordOf,
  offersTransporterTypeFlow = false
}) {
  return {
    'notification-type': notificationTypePage,
    'origin-of-the-import': originPage,
    'what-are-you-importing': whatAreYouImportingPageOf({
      ...IDENTIFICATION_OPTIONS,
      withAddedLiveRows: true
    }),
    'reason-for-import': reasonForImportPage,
    'consignment-details': consignmentDetailsPageOf(IDENTIFICATION_OPTIONS),
    'consignment-gross-weight': grossWeightPage,
    'animal-identification-details': animalIdentificationDetailsPageOf(
      IDENTIFICATION_OPTIONS
    ),
    'additional-animal-details': additionalAnimalDetailsPage,
    'arrival-details': arrivalDetailsPage,
    'transit-countries': transitCountriesPage,
    transporter: transporterPageOf({
      showsChosenTransporterSummary: true,
      addButtonBesideSearch: true,
      guidanceNeedsChosenLiveAnimals: true,
      offersTransporterTypeFlow
    }),
    'transporter-add': transporterAddPage,
    'transporter-add-private': transporterAddPrivatePageOf({
      dashboardAddressOf,
      addressLookup: true,
      offersTransporterTypeFlow
    }),
    'transporter-add-commercial': transporterAddCommercialPageOf({
      dashboardAddressOf,
      addressLookup: true,
      offersTransporterTypeFlow
    }),
    'upload-documents': uploadDocumentsPageOf({ confirmsRemoval: true }),
    'delete-document': deleteDocumentPage,
    'roles-and-addresses': rolesAndAddressesPageOf({
      asksForContactAddress: false,
      offersRemove: true,
      identificationOptions: IDENTIFICATION_OPTIONS
    }),
    'review-notification': reviewNotificationPageOf({
      ...REVIEW_OPTIONS,
      offersDelete: true,
      recordOf,
      dashboardAddressOf
    }),
    declaration: declarationPageOf({
      identificationOptions: IDENTIFICATION_OPTIONS
    }),
    'notification-submitted': notificationSubmittedPageOf({
      dashboardAddressOf,
      startNotificationAddressOf: (ctx) =>
        linkAddressOf(ctx, ctx.page.content.text.amend.newNotification),
      showsStayOnlyForLiveAnimals: true,
      identificationOptions: IDENTIFICATION_OPTIONS
    }),
    'notification-hub': notificationHubPageOf({
      dashboardAddressOf,
      asksForContactAddress: false,
      identificationOptions: IDENTIFICATION_OPTIONS
    }),
    'consignment-address-select': consignmentAddressSelectPageOf({
      addsThroughSectionPages: true,
      addButtonBesideHeading: true,
      offersSaveAndReturn: true
    }),
    'consignment-add-address': consignmentAddAddressPage,
    'cph-number': cphNumberPageOf({ offersSaveAndReturn: true }),
    'permanent-address-animals': permanentAddressAnimalsPageOf({
      speciesWithCommonName: IDENTIFICATION_OPTIONS.speciesWithCommonName
    })
  }
}

const isFindAddressForSection = (ctx) =>
  ['find-address', 'find-address-select'].includes(ctx.page.id) &&
  Boolean(ctx.query[SECTION_QUERY_NAME])

/**
 * The notification pages' hooks, by page id, and whether a page is one of
 * them: one of those pages, or a find address page for a notification's
 * address section.
 * @param {object} options
 * @param {function(object): string} options.dashboardAddressOf - the dashboard address, given the hook context
 * @param {function(object, string): (object|undefined)} [options.recordOf] - the record, given the hook context and a reference, the review page shows
 * @param {boolean} [options.offersTransporterTypeFlow] - the transporter page and the add transporter pages offer the transporter type flow
 * @returns {{ pages: object, isNotificationPage: function(object): boolean }}
 */
function notificationPagesOf(options) {
  const pages = notificationPageHooksOf(options)
  return {
    pages,
    isNotificationPage: (ctx) =>
      Object.hasOwn(pages, ctx.page.id) || isFindAddressForSection(ctx)
  }
}

module.exports = { REVIEW_OPTIONS, notificationPagesOf }
