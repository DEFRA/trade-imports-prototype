const {
  firstNotificationPageHooksOf
} = require('../converted-heroku/first-notification-pages')
const { CHED_REFERENCE_FORMAT } = require('../converted-heroku/draft-reference')

module.exports = firstNotificationPageHooksOf({
  asksForContactAddress: true,
  addButtonBesideHeading: false,
  addAddressThrough: 'declared-link',
  addressBookForm: 'designed',
  reviewLayout: 'by-part',
  recordHeaderForm: 'none',
  linksBelowAddress: false,
  referenceFormat: CHED_REFERENCE_FORMAT,
  dashboardForm: 'ipaffs'
})
