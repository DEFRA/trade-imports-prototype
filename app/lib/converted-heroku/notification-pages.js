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
const { consignmentAddAddressPageOf } = require('./consignment-add-address')
const { notificationTypePageOf } = require('./notification-type')
const { grossWeightPage } = require('./gross-weight')
const { linkAddressOf } = require('./page-links')
const { SECTION_QUERY_NAME } = require('./picker-address')
const {
  leftOutWhileMakingTemplate,
  refusingOnlyGivenAnswersWhileMakingTemplate,
  returningToReviewWhileAmending,
  savingChangedTemplateSectionOnContinue
} = require('./notification-mode')

const IDENTIFICATION_OPTIONS = {
  speciesWithCommonName: true,
  identificationByFieldSet: true
}

const REVIEW_OPTIONS = {
  asksForContactAddress: false,
  reviewLayout: 'by-commodity',
  identificationOptions: IDENTIFICATION_OPTIONS
}

function notificationPageHooksOf({
  dashboardAddressOf,
  recordOf,
  offersTransporterTypeFlow = false,
  offersAddressDesigns = false,
  returnsTransportersToAddressBook = false,
  referenceFormat
}) {
  return {
    'notification-type': notificationTypePageOf({ referenceFormat }),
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
      offersTransporterTypeFlow,
      returnsTransportersToAddressBook
    }),
    'transporter-add-commercial': transporterAddCommercialPageOf({
      dashboardAddressOf,
      addressLookup: true,
      offersTransporterTypeFlow,
      returnsTransportersToAddressBook
    }),
    'upload-documents': leftOutWhileMakingTemplate(
      uploadDocumentsPageOf({ confirmsRemoval: true }),
      'notification-hub'
    ),
    'delete-document': deleteDocumentPage,
    'roles-and-addresses': rolesAndAddressesPageOf({
      asksForContactAddress: false,
      offersRemove: true,
      identificationOptions: IDENTIFICATION_OPTIONS,
      offersAddressDesigns
    }),
    'review-notification': reviewNotificationPageOf({
      ...REVIEW_OPTIONS,
      offersDelete: true,
      recordOf,
      dashboardAddressOf
    }),
    declaration: leftOutWhileMakingTemplate(
      declarationPageOf({ identificationOptions: IDENTIFICATION_OPTIONS }),
      'review-notification'
    ),
    'notification-submitted': leftOutWhileMakingTemplate(
      notificationSubmittedPageOf({
        dashboardAddressOf,
        startNotificationAddressOf: (ctx) =>
          linkAddressOf(ctx, ctx.page.content.text.amend.newNotification),
        showsStayOnlyForLiveAnimals: true,
        identificationOptions: IDENTIFICATION_OPTIONS
      }),
      'review-notification'
    ),
    'notification-hub': notificationHubPageOf({
      dashboardAddressOf,
      asksForContactAddress: false,
      identificationOptions: IDENTIFICATION_OPTIONS
    }),
    'consignment-address-select': consignmentAddressSelectPageOf({
      addAddressThrough: 'section-pages',
      addButtonBesideHeading: true,
      offersSaveAndReturn: true,
      offersAddressDesigns,
      largeType: true
    }),
    'consignment-add-address': consignmentAddAddressPageOf({
      offersAddressDesigns
    }),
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
 * Question pages' hooks, by page id, each refusing, while a template is being
 * made, only the answers the visitor gave; while one section of a template
 * is changed, saving the template when the visitor continues; and, while a
 * notification is amended, returning to the review when the visitor saves
 * and returns to it.
 *
 * @param {object} pages question pages' hooks, by page id
 * @returns {object}
 */
const followingNotificationModeOnEachPage = (pages) =>
  Object.fromEntries(
    Object.entries(pages).map(([pageId, page]) => [
      pageId,
      returningToReviewWhileAmending(
        savingChangedTemplateSectionOnContinue(
          refusingOnlyGivenAnswersWhileMakingTemplate(page)
        )
      )
    ])
  )

/**
 * The notification pages' hooks, by page id, and whether a page is one of
 * them: one of those pages, or a find address page for a notification's
 * address section. While a template is being made, each page refuses only
 * the answers the visitor gave, the upload documents page redirects to the
 * overview, and the declaration and submitted pages redirect to the review.
 * While one section of a template is changed, continuing from a page saves
 * the template. While a notification is amended, saving and returning to the
 * review from a page opens the review.
 * @param {object} options
 * @param {function(object): string} options.dashboardAddressOf - the dashboard address, given the hook context
 * @param {function(object, string): (object|undefined)} [options.recordOf] - the record, given the hook context and a reference, the review page shows
 * @param {boolean} [options.offersTransporterTypeFlow] - the transporter page and the add transporter pages offer the transporter type flow
 * @param {boolean} [options.offersAddressDesigns] - the roles and addresses page, the address pickers and the add address page follow the session's address types design
 * @param {boolean} [options.returnsTransportersToAddressBook] - the add transporter pages return to the address book while the session is adding a transporter from it
 * @param {object} [options.referenceFormat] - the draft reference format, from draft-reference, of each notification's reference; the GBN format when not given
 * @returns {{ pages: object, isNotificationPage: function(object): boolean }}
 */
function notificationPagesOf(options) {
  const pages = followingNotificationModeOnEachPage(
    notificationPageHooksOf(options)
  )
  return {
    pages,
    isNotificationPage: (ctx) =>
      Object.hasOwn(pages, ctx.page.id) || isFindAddressForSection(ctx)
  }
}

module.exports = {
  REVIEW_OPTIONS,
  notificationPagesOf,
  followingNotificationModeOnEachPage
}
