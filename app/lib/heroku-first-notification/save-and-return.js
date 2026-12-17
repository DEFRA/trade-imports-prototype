const OVERVIEW_ADDRESS = '/notification-hub'

const isSaveAndReturn = (ctx) => ctx.body.action === 'hub'

const returnToOverview = (ctx) =>
  isSaveAndReturn(ctx) ? { redirect: OVERVIEW_ADDRESS } : undefined

module.exports = { OVERVIEW_ADDRESS, isSaveAndReturn, returnToOverview }
