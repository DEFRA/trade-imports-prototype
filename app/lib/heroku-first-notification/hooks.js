const {
  firstNotificationPageHooksOf
} = require('../converted-heroku/first-notification-pages')

module.exports = firstNotificationPageHooksOf({
  asksForContactAddress: true,
  addButtonBesideHeading: false,
  addressBookForm: 'designed',
  reviewLayout: 'by-part',
  recordHeaderForm: 'none',
  linksBelowAddress: false
})
