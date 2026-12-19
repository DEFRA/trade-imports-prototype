const { ensureDraftReference } = require('../converted-heroku/draft-reference')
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
const { uploadDocumentsPage } = require('./upload-documents')
const { rolesAndAddressesPage } = require('./roles-and-addresses')
const {
  contactAddressForConsignmentPage
} = require('./contact-address-for-consignment')
const { reviewNotificationPage } = require('./review-notification')
const { declarationPage } = require('./declaration')
const { notificationSubmittedPage } = require('./notification-submitted')
const { startNotification } = require('../converted-heroku/start-notification')
const { notificationHubPage } = require('./notification-hub')
const { dashboardPage } = require('./dashboard')
const { addressOfPage } = require('../converted-heroku/journey-pages')
const { cphNumberPage } = require('./cph-number')
const {
  transporterAddPage,
  transporterAddPrivatePageOf,
  transporterAddCommercialPageOf
} = require('../converted-heroku/transporter-add')
const { permanentAddressAnimalsPage } = require('./permanent-address-animals')
const { consignmentAddressSelectPage } = require('./consignment-address-select')
const { addressBookPage } = require('./address-book')
const { addressBookAddPage } = require('./address-book-add')
const { addressBookLookupPage } = require('./address-book-lookup')
const { addressBookViewPage } = require('./address-book-view')
const { deleteAddressPage } = require('./delete-address')

const dashboardAddressOf = (ctx) => addressOfPage(ctx.journey, 'dashboard')

const hooks = {
  context(ctx) {
    ensureDraftReference(ctx.data)
  },

  routes(router, journey) {
    const startPath = `${journey.basePath}/start`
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
  'upload-documents': uploadDocumentsPage,
  'roles-and-addresses': rolesAndAddressesPage,
  'consignment-address-select': consignmentAddressSelectPage,
  'cph-number': cphNumberPage,
  'transporter-add': transporterAddPage,
  'transporter-add-private': transporterAddPrivatePageOf({
    dashboardAddressOf
  }),
  'transporter-add-commercial': transporterAddCommercialPageOf({
    dashboardAddressOf
  }),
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
