const { ensureDraftReference } = require('../converted-heroku/draft-reference')
const {
  notificationPagesOf
} = require('../converted-heroku/notification-pages')
const {
  findAddressPage,
  findAddressSelectPage
} = require('../converted-heroku/find-address')
const { linkAddressOf } = require('../converted-heroku/page-links')
const {
  changeTransporterPage,
  deleteTransporterPage
} = require('./manage-transporter')
const { transporterTypePage } = require('./transporter-type')

const dashboardAddressOf = (ctx) => linkAddressOf(ctx, 'Dashboard')

const { pages: notificationPages, isNotificationPage } = notificationPagesOf({
  dashboardAddressOf,
  offersTransporterTypeFlow: true
})

const transporterTypeFlowPages = {
  'transporter-type': transporterTypePage,
  'change-transporter': changeTransporterPage,
  'delete-transporter': deleteTransporterPage
}

const isTransporterTypeFlowPage = (ctx) =>
  Object.hasOwn(transporterTypeFlowPages, ctx.page.id)

module.exports = {
  context(ctx) {
    if (isNotificationPage(ctx) || isTransporterTypeFlowPage(ctx)) {
      ensureDraftReference(ctx.data)
    }
  },

  ...notificationPages,
  ...transporterTypeFlowPages,
  'find-address': findAddressPage,
  'find-address-select': findAddressSelectPage
}
