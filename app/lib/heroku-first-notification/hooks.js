const {
  firstNotificationPageHooksOf
} = require('../converted-heroku/first-notification-pages')
const {
  contactAddressForConsignmentPage
} = require('./contact-address-for-consignment')
const { addressBookPage } = require('./address-book')
const { addressBookAddPageOf } = require('../converted-heroku/address-book-add')
const {
  addressBookLookupPageOf
} = require('../converted-heroku/address-book-lookup')
const {
  addressBookViewPageOf
} = require('../converted-heroku/address-book-view')
const { deleteAddressPageOf } = require('../converted-heroku/delete-address')

const asksForContactAddress = true

const hooks = {
  ...firstNotificationPageHooksOf({
    asksForContactAddress,
    addButtonBesideHeading: false,
    addAddressThrough: 'address-book',
    reviewLayout: 'by-part',
    recordHeaderForm: 'none',
    linksBelowAddress: false
  }),

  'contact-address-for-consignment': contactAddressForConsignmentPage,
  'address-book': addressBookPage,
  'address-book-add': addressBookAddPageOf(),
  'address-book-lookup': addressBookLookupPageOf({ asksForContactAddress }),
  'address-book-view': addressBookViewPageOf(),
  'delete-address': deleteAddressPageOf()
}

module.exports = hooks
