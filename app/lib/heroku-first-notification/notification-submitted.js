const { outstandingFollowUps } = require('./submission')
const { addressOfPage } = require('../converted-heroku/journey-pages')

const notificationSubmittedPage = {
  get(ctx, model) {
    const { followUps } = ctx.page.content.text
    Object.assign(model, {
      notificationReference: ctx.data.notificationReference,
      dashboardAddress: addressOfPage(ctx.journey, 'dashboard'),
      outstandingFollowUps: outstandingFollowUps(ctx.data).map(
        (followUp) => followUps[followUp]
      )
    })
  }
}

module.exports = { notificationSubmittedPage }
