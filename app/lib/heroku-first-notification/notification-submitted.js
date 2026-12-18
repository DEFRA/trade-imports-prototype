const { outstandingFollowUps } = require('./submission')

const notificationSubmittedPage = {
  get(ctx, model) {
    const { followUps } = ctx.page.content.text
    Object.assign(model, {
      notificationReference: ctx.data.notificationReference,
      outstandingFollowUps: outstandingFollowUps(ctx.data).map(
        (followUp) => followUps[followUp]
      )
    })
  }
}

module.exports = { notificationSubmittedPage }
