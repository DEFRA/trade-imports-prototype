const {
  firstNotificationPageHooksOf
} = require('../converted-heroku/first-notification-pages')
const { postcodeLookupPage } = require('../converted-heroku/postcode-lookup')

module.exports = {
  ...firstNotificationPageHooksOf({
    asksForContactAddress: false,
    addButtonBesideHeading: true,
    addressBookForm: 'as-built',
    reviewLayout: 'as-built',
    recordHeaderForm: 'as-built',
    linksBelowAddress: true
  }),

  'postcode-lookup': postcodeLookupPage
}
