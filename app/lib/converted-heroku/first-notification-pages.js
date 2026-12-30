const {
  GBN_REFERENCE_FORMAT,
  matchDraftReferenceToFormat
} = require('./draft-reference')
const { addressOfPage } = require('./journey-pages')
const { startNotification } = require('./start-notification')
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
const { rolesAndAddressesPageOf } = require('./roles-and-addresses')
const {
  consignmentAddressSelectPageOf
} = require('./consignment-address-select')
const { cphNumberPageOf } = require('./cph-number')
const { permanentAddressAnimalsPageOf } = require('./permanent-address-animals')
const { reviewNotificationPageOf } = require('./review-notification')
const { declarationPageOf } = require('./declaration')
const { notificationSubmittedPageOf } = require('./notification-submitted')
const { notificationHubPageOf } = require('./notification-hub')
const {
  SUBMITTED_QUERY_NAME,
  submittedRecordOf
} = require('./dashboard-notifications')
const {
  contactAddressForConsignmentPage
} = require('./contact-address-for-consignment')
const {
  firstNotificationDashboardPageOf
} = require('./first-notification-dashboard')
const {
  firstNotificationAddressBookPage
} = require('./first-notification-address-book')
const { addressBookAddPageOf } = require('./address-book-add')
const { addressBookLookupPageOf } = require('./address-book-lookup')
const { addressBookViewPageOf } = require('./address-book-view')
const { deleteAddressPageOf } = require('./delete-address')

/**
 * The address that starts a new notification in a journey.
 * @param {{ basePath: string }} journey
 * @returns {string} the journey's base path followed by `/start`
 */
const startAddressOf = (journey) => `${journey.basePath}/start`

const ownDashboardAddressOf = (ctx) => addressOfPage(ctx.journey, 'dashboard')

function addressBookOptionsOf(addressBookForm) {
  const optionsByForm = {
    designed: {
      choosesCategory: false,
      detailsForm: 'designed',
      opensFindAddress: true,
      returnsTransportersToAddressBook: false
    },
    'as-built': {
      choosesCategory: true,
      detailsForm: 'as-built',
      opensFindAddress: false,
      returnsTransportersToAddressBook: true
    }
  }
  const { choosesCategory, ...shared } = optionsByForm[addressBookForm]
  return {
    ...shared,
    addPage: {
      choosesCategory,
      opensFindAddress: shared.opensFindAddress,
      returnsTransportersToAddressBook: shared.returnsTransportersToAddressBook
    }
  }
}

/**
 * The hooks of the first notification design, keyed by page id: a `context`
 * hook that matches the draft reference to the reference format on every page; a
 * `routes` hook whose start address starts a new notification and opens the
 * journey's start page; and the pages from the origin of the import to the
 * submitted page, with the transporter add pages, the address picker, the
 * CPH number and permanent address pages, the contact address page, whose add
 * a new branch address opens the address the page declares under its
 * `addBranchAddress` words, the overview, the dashboard, whose View opens the
 * review of a submitted notification by its submitted id and goes back to the
 * dashboard, and the address book's list, add, add details, view and delete
 * pages. The transporter add pages' Cancel, the review, the submitted page
 * and the overview open the journey's own `dashboard` page.
 * @param {object} options
 * @param {boolean} options.asksForContactAddress - whether a notification needs a contact address to be complete, and the overview and review list it
 * @param {boolean} options.addButtonBesideHeading - puts the address picker's Add a new address beside its heading
 * @param {'address-book'|'declared-link'} [options.addAddressThrough] - what the address picker's Add a new address opens, with the section: 'address-book' (the default) the journey's own address book add details, and 'declared-link' the address the picker declares under its Add a new address words
 * @param {'designed'|'as-built'} options.addressBookForm - the form of the address book: one address type chosen on its add page, with the add details as designed; or one of three groups chosen on its add page, each opening the add details with no find address, the add details in its as-built form, and transporters added from the address book returning to it
 * @param {'by-part'|'as-built'} options.reviewLayout - the layout of the review's cards: one card for each part of the goods, or one card for each commodity code
 * @param {'none'|'as-built'} options.recordHeaderForm - the form of the record header heading the review: none, or the reference with its status, Copy as new and Delete, the date created and the customs document code
 * @param {boolean} options.linksBelowAddress - puts the roles and addresses page's links below each chosen address
 * @param {object} [options.referenceFormat] - a format draft-reference exports, which every draft reference is matched to; the GBN format when not given
 * @param {'designed'|'ipaffs'} [options.dashboardForm] - the dashboard's form, as the first notification dashboard takes it; 'designed' when not given
 * @returns {object} the hooks keyed by page id, with `context` and `routes`
 */
const firstNotificationPageHooksOf = ({
  asksForContactAddress,
  addButtonBesideHeading,
  addAddressThrough = 'address-book',
  addressBookForm,
  reviewLayout,
  recordHeaderForm,
  linksBelowAddress,
  referenceFormat = GBN_REFERENCE_FORMAT,
  dashboardForm = 'designed'
}) => {
  const addressBook = addressBookOptionsOf(addressBookForm)
  return {
    context(ctx) {
      matchDraftReferenceToFormat(ctx.data, { format: referenceFormat })
    },

    routes(router, journey) {
      const startAddress = startAddressOf(journey)
      router.get(startAddress, (req, res) => {
        startNotification(req.session.data, { sessionKeys: journey.session })
        res.redirect(addressOfPage(journey, journey.start))
      })
      return { START_NOTIFICATION: startAddress }
    },

    'origin-of-the-import': originPage,
    'what-are-you-importing': whatAreYouImportingPageOf(),
    'reason-for-import': reasonForImportPage,
    'consignment-details': consignmentDetailsPageOf(),
    'animal-identification-details': animalIdentificationDetailsPageOf(),
    'additional-animal-details': additionalAnimalDetailsPage,
    'arrival-details': arrivalDetailsPage,
    'transit-countries': transitCountriesPage,
    transporter: transporterPageOf(),
    'transporter-add': transporterAddPage,
    'transporter-add-private': transporterAddPrivatePageOf({
      dashboardAddressOf: ownDashboardAddressOf,
      returnsTransportersToAddressBook:
        addressBook.returnsTransportersToAddressBook
    }),
    'transporter-add-commercial': transporterAddCommercialPageOf({
      dashboardAddressOf: ownDashboardAddressOf,
      returnsTransportersToAddressBook:
        addressBook.returnsTransportersToAddressBook
    }),
    'upload-documents': uploadDocumentsPageOf({ confirmsRemoval: false }),
    'roles-and-addresses': rolesAndAddressesPageOf({
      asksForContactAddress,
      linksBelowAddress
    }),
    'consignment-address-select': consignmentAddressSelectPageOf({
      addAddressThrough,
      addButtonBesideHeading
    }),
    'cph-number': cphNumberPageOf(),
    'permanent-address-animals': permanentAddressAnimalsPageOf(),
    'review-notification': reviewNotificationPageOf({
      asksForContactAddress,
      reviewLayout,
      recordOf: (ctx, submittedId) => submittedRecordOf(ctx.data, submittedId),
      dashboardAddressOf: ownDashboardAddressOf,
      requestedRecordQuery: {
        queryName: SUBMITTED_QUERY_NAME,
        logField: 'submittedId'
      },
      recordHeaderForm,
      requestedRecordGoesBackToDashboard: true
    }),
    declaration: declarationPageOf(),
    'notification-submitted': notificationSubmittedPageOf({
      dashboardAddressOf: ownDashboardAddressOf,
      startNotificationAddressOf: (ctx) => startAddressOf(ctx.journey)
    }),
    'notification-hub': notificationHubPageOf({
      dashboardAddressOf: ownDashboardAddressOf,
      asksForContactAddress
    }),
    'contact-address-for-consignment': contactAddressForConsignmentPage,
    dashboard: firstNotificationDashboardPageOf({ form: dashboardForm }),
    'address-book': firstNotificationAddressBookPage,
    'address-book-add': addressBookAddPageOf(addressBook.addPage),
    'address-book-lookup': addressBookLookupPageOf({
      asksForContactAddress,
      detailsForm: addressBook.detailsForm,
      opensFindAddress: addressBook.opensFindAddress
    }),
    'address-book-view': addressBookViewPageOf(),
    'delete-address': deleteAddressPageOf()
  }
}

module.exports = { firstNotificationPageHooksOf, startAddressOf }
