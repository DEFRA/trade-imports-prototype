const { addressOfPage } = require('../converted-heroku/journey-pages')

const overviewAddressOf = (ctx) =>
  addressOfPage(ctx.journey, 'notification-hub')

const isSaveAndReturn = (ctx) => ctx.body.action === 'hub'

const returnToOverview = (ctx) =>
  isSaveAndReturn(ctx) ? { redirect: overviewAddressOf(ctx) } : undefined

module.exports = { overviewAddressOf, isSaveAndReturn, returnToOverview }
