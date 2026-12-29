const {
  firstNotificationPageHooksOf
} = require('../converted-heroku/first-notification-pages')
const { CHED_REFERENCE_FORMAT } = require('../converted-heroku/draft-reference')
const { declaredDashboardAddressOf } = require('../converted-heroku/page-links')

module.exports = firstNotificationPageHooksOf({
  asksForContactAddress: true,
  addButtonBesideHeading: false,
  addressBookForm: 'designed',
  reviewLayout: 'by-part',
  recordHeaderForm: 'none',
  linksBelowAddress: false,
  referenceFormat: CHED_REFERENCE_FORMAT,
  dashboardAddressOf: declaredDashboardAddressOf
})
