const { ensureDraftReference } = require('./draft-reference')
const { originPage } = require('./origin')
const { whatAreYouImportingPage } = require('./what-are-you-importing')
const { reasonForImportPage } = require('./reason-for-import')
const { consignmentDetailsPage } = require('./consignment-details')
const {
  animalIdentificationDetailsPage
} = require('./animal-identification-details')
const { additionalAnimalDetailsPage } = require('./additional-animal-details')
const { arrivalDetailsPage } = require('./arrival-details')
const { transitCountriesPage } = require('./transit-countries')
const { transporterPage } = require('./transporter')
const { uploadDocumentsPage } = require('./upload-documents')
const { rolesAndAddressesPage } = require('./roles-and-addresses')
const {
  contactAddressForConsignmentPage
} = require('./contact-address-for-consignment')
const { reviewNotificationPage } = require('./review-notification')
const { declarationPage } = require('./declaration')
const { notificationSubmittedPage } = require('./notification-submitted')
const { startNotification } = require('./start-notification')
const { notificationHubPage } = require('./notification-hub')
const { dashboardPage } = require('./dashboard')
const { addressOfPage } = require('../converted-heroku/journey-pages')
const { cphNumberPage } = require('./cph-number')
const {
  transporterAddPage,
  transporterAddPrivatePage,
  transporterAddCommercialPage
} = require('./transporter-add')
const { permanentAddressAnimalsPage } = require('./permanent-address-animals')
const { consignmentAddressSelectPage } = require('./consignment-address-select')
const { addressBookPage } = require('./address-book')
const { addressBookAddPage } = require('./address-book-add')
const { addressBookLookupPage } = require('./address-book-lookup')
const { addressBookViewPage } = require('./address-book-view')
const { deleteAddressPage } = require('./delete-address')

const hooks = {
  context(ctx) {
    ensureDraftReference(ctx.data)
  },

  routes(router, journey) {
    const startPath = `${journey.basePath}/start`
    router.get(startPath, (req, res) => {
      startNotification(req.session.data)
      res.redirect(addressOfPage(journey, journey.start))
    })
    return { START_NOTIFICATION: startPath }
  },

  'origin-of-the-import': originPage,
  'what-are-you-importing': whatAreYouImportingPage,
  'reason-for-import': reasonForImportPage,
  'consignment-details': consignmentDetailsPage,
  'animal-identification-details': animalIdentificationDetailsPage,
  'additional-animal-details': additionalAnimalDetailsPage,
  'arrival-details': arrivalDetailsPage,
  'transit-countries': transitCountriesPage,
  transporter: transporterPage,
  'upload-documents': uploadDocumentsPage,
  'roles-and-addresses': rolesAndAddressesPage,
  'consignment-address-select': consignmentAddressSelectPage,
  'cph-number': cphNumberPage,
  'transporter-add': transporterAddPage,
  'transporter-add-private': transporterAddPrivatePage,
  'transporter-add-commercial': transporterAddCommercialPage,
  'permanent-address-animals': permanentAddressAnimalsPage,
  'contact-address-for-consignment': contactAddressForConsignmentPage,
  'review-notification': reviewNotificationPage,
  declaration: declarationPage,
  'notification-submitted': notificationSubmittedPage,
  'notification-hub': notificationHubPage,
  dashboard: dashboardPage,
  'address-book': addressBookPage,
  'address-book-add': addressBookAddPage,
  'address-book-lookup': addressBookLookupPage,
  'address-book-view': addressBookViewPage,
  'delete-address': deleteAddressPage
}

module.exports = hooks
