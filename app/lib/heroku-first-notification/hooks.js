const {
  matchDraftReferenceToFormat
} = require('../converted-heroku/draft-reference')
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
  uploadDocumentsPageOf
} = require('../converted-heroku/upload-documents')
const {
  rolesAndAddressesPageOf
} = require('../converted-heroku/roles-and-addresses')
const {
  contactAddressForConsignmentPage
} = require('./contact-address-for-consignment')
const {
  reviewNotificationPageOf
} = require('../converted-heroku/review-notification')
const { declarationPageOf } = require('../converted-heroku/declaration')
const {
  notificationSubmittedPageOf
} = require('../converted-heroku/notification-submitted')
const { startNotification } = require('../converted-heroku/start-notification')
const {
  notificationHubPageOf
} = require('../converted-heroku/notification-hub')
const { dashboardPage } = require('./dashboard')
const {
  SUBMITTED_QUERY_NAME,
  submittedNotificationRecordOf
} = require('./dashboard-notifications')
const { addressOfPage } = require('../converted-heroku/journey-pages')
const { cphNumberPageOf } = require('../converted-heroku/cph-number')
const {
  transporterAddPage,
  transporterAddPrivatePageOf,
  transporterAddCommercialPageOf
} = require('../converted-heroku/transporter-add')
const {
  permanentAddressAnimalsPageOf
} = require('../converted-heroku/permanent-address-animals')
const {
  consignmentAddressSelectPageOf
} = require('../converted-heroku/consignment-address-select')
const { addressBookPage } = require('./address-book')
const { addressBookAddPageOf } = require('../converted-heroku/address-book-add')
const {
  addressBookLookupPageOf
} = require('../converted-heroku/address-book-lookup')
const {
  addressBookViewPageOf
} = require('../converted-heroku/address-book-view')
const { deleteAddressPageOf } = require('../converted-heroku/delete-address')

const dashboardAddressOf = (ctx) => addressOfPage(ctx.journey, 'dashboard')
const startPathOf = (journey) => `${journey.basePath}/start`
const startNotificationAddressOf = (ctx) => startPathOf(ctx.journey)
const asksForContactAddress = true

const hooks = {
  context(ctx) {
    matchDraftReferenceToFormat(ctx.data)
  },

  routes(router, journey) {
    const startPath = startPathOf(journey)
    router.get(startPath, (req, res) => {
      startNotification(req.session.data, { sessionKeys: journey.session })
      res.redirect(addressOfPage(journey, journey.start))
    })
    return { START_NOTIFICATION: startPath }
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
  'upload-documents': uploadDocumentsPageOf({ confirmsRemoval: false }),
  'roles-and-addresses': rolesAndAddressesPageOf({ asksForContactAddress }),
  'consignment-address-select': consignmentAddressSelectPageOf(),
  'cph-number': cphNumberPageOf(),
  'transporter-add': transporterAddPage,
  'transporter-add-private': transporterAddPrivatePageOf({
    dashboardAddressOf
  }),
  'transporter-add-commercial': transporterAddCommercialPageOf({
    dashboardAddressOf
  }),
  'permanent-address-animals': permanentAddressAnimalsPageOf(),
  'contact-address-for-consignment': contactAddressForConsignmentPage,
  'review-notification': reviewNotificationPageOf({
    asksForContactAddress,
    recordOf: (ctx, submittedId) =>
      submittedNotificationRecordOf(ctx.data, submittedId),
    dashboardAddressOf,
    requestedRecordQuery: {
      queryName: SUBMITTED_QUERY_NAME,
      logField: 'submittedId'
    },
    showsRecordHeader: false,
    requestedRecordGoesBackToDashboard: true
  }),
  declaration: declarationPageOf(),
  'notification-submitted': notificationSubmittedPageOf({
    dashboardAddressOf,
    startNotificationAddressOf
  }),
  'notification-hub': notificationHubPageOf({
    dashboardAddressOf,
    asksForContactAddress
  }),
  dashboard: dashboardPage,
  'address-book': addressBookPage,
  'address-book-add': addressBookAddPageOf(),
  'address-book-lookup': addressBookLookupPageOf({ asksForContactAddress }),
  'address-book-view': addressBookViewPageOf(),
  'delete-address': deleteAddressPageOf()
}

module.exports = hooks
