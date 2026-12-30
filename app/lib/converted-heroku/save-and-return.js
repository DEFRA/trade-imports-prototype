const { linkAddressOf } = require('./page-links')

const SAVE_AND_RETURN_ACTION = 'hub'

const overviewAddressOf = (ctx) => linkAddressOf(ctx, 'Notification overview')

const isSaveAndReturn = (ctx) => ctx.body.action === SAVE_AND_RETURN_ACTION

const asSaveAndReturn = (ctx) => ({
  ...ctx,
  body: { ...ctx.body, action: SAVE_AND_RETURN_ACTION }
})

const returnToOverview = (ctx) =>
  isSaveAndReturn(ctx) ? { redirect: overviewAddressOf(ctx) } : undefined

module.exports = {
  overviewAddressOf,
  isSaveAndReturn,
  asSaveAndReturn,
  returnToOverview
}
