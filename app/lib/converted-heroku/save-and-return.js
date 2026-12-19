const { linkAddressOf } = require('./page-links')

const overviewAddressOf = (ctx) => linkAddressOf(ctx, 'Notification overview')

const isSaveAndReturn = (ctx) => ctx.body.action === 'hub'

const returnToOverview = (ctx) =>
  isSaveAndReturn(ctx) ? { redirect: overviewAddressOf(ctx) } : undefined

module.exports = { overviewAddressOf, isSaveAndReturn, returnToOverview }
