const {
  firstNotificationPageHooksOf
} = require('../converted-heroku/first-notification-pages')
const {
  contactAddressForConsignmentPage
} = require('./contact-address-for-consignment')

const hooks = {
  ...firstNotificationPageHooksOf({
    asksForContactAddress: true,
    addButtonBesideHeading: false,
    addressBookForm: 'designed',
    reviewLayout: 'by-part',
    recordHeaderForm: 'none',
    linksBelowAddress: false
  }),

  'contact-address-for-consignment': contactAddressForConsignmentPage
}

module.exports = hooks
