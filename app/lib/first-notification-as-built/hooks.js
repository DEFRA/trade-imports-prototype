const {
  firstNotificationPageHooksOf
} = require('../converted-heroku/first-notification-pages')

module.exports = firstNotificationPageHooksOf({
  asksForContactAddress: false,
  addButtonBesideHeading: true,
  addAddressThrough: 'page-link',
  reviewLayout: 'as-built',
  recordHeaderForm: 'as-built',
  linksBelowAddress: true
})
