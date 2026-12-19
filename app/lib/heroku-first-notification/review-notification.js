const { refusal } = require('../converted-heroku/page-errors')
const { overviewAddressOf } = require('../converted-heroku/save-and-return')
const { reviewOf } = require('./review-cards')

const reviewNotificationPage = {
  getOnError: true,

  get(ctx, model) {
    Object.assign(model, {
      overviewAddress: overviewAddressOf(ctx),
      ...reviewOf(ctx)
    })
  },

  validate(ctx) {
    const { errorList } = reviewOf(ctx)
    if (errorList.length === 0) {
      return { ok: true, value: {} }
    }
    return refusal({
      values: {},
      errors: Object.fromEntries(errorList.map((error) => [error.href, error]))
    })
  }
}

module.exports = { reviewNotificationPage }
