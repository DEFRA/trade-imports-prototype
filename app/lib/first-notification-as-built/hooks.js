const {
  firstNotificationPageHooksOf
} = require('../converted-heroku/first-notification-pages')
const { linkAddressOf } = require('../converted-heroku/page-links')

module.exports = firstNotificationPageHooksOf({
  dashboardAddressOf: (ctx) => linkAddressOf(ctx, 'Dashboard')
})
