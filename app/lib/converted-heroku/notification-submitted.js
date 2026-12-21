const { outstandingFollowUps } = require('./submission')

/**
 * The submitted page's hooks.
 * @param {object} options
 * @param {(ctx: object) => string} options.dashboardAddressOf The address of the dashboard the visitor returns to.
 * @param {(ctx: object) => string} options.startNotificationAddressOf The address that starts a new notification.
 * @param {boolean} [options.showsStayOnlyForLiveAnimals] Whether the page says how long the animals stay at the place of destination only when the notification is for live animals.
 * @param {object} [options.identificationOptions] The options the journey names species and chooses identification fields with.
 */
function notificationSubmittedPageOf({
  dashboardAddressOf,
  startNotificationAddressOf,
  showsStayOnlyForLiveAnimals = false,
  identificationOptions
}) {
  return {
    get(ctx, model) {
      const { followUps } = ctx.page.content.text
      Object.assign(model, {
        notificationReference: ctx.data.notificationReference,
        dashboardAddress: dashboardAddressOf(ctx),
        startNotificationAddress: startNotificationAddressOf(ctx),
        outstandingFollowUps: outstandingFollowUps(
          ctx.data,
          identificationOptions
        ).map((followUp) => followUps[followUp]),
        showsStayAtDestination:
          !showsStayOnlyForLiveAnimals ||
          ctx.data.notificationType === 'live-animals'
      })
    }
  }
}

module.exports = { notificationSubmittedPageOf }
