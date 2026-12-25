const {
  findAddressPage,
  findAddressSelectPage
} = require('../converted-heroku/find-address')
const {
  researchRoundNotificationHooksOf
} = require('../converted-heroku/research-round-notification-hooks')

const { hooks } = researchRoundNotificationHooksOf()

module.exports = {
  ...hooks,
  'find-address': findAddressPage,
  'find-address-select': findAddressSelectPage
}
