const {
  firstNotificationPageHooksOf,
  startAddressOf
} = require('../converted-heroku/first-notification-pages')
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
const asksForContactAddress = true

const hooks = {
  ...firstNotificationPageHooksOf({ dashboardAddressOf }),

  'upload-documents': uploadDocumentsPageOf({ confirmsRemoval: false }),
  'roles-and-addresses': rolesAndAddressesPageOf({ asksForContactAddress }),
  'consignment-address-select': consignmentAddressSelectPageOf(),
  'cph-number': cphNumberPageOf(),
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
    startNotificationAddressOf: (ctx) => startAddressOf(ctx.journey)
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
