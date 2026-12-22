const { addressOfPage } = require('../converted-heroku/journey-pages')
const {
  answersOfListedNotification,
  listedNotificationOf
} = require('../converted-heroku/dashboard-notifications')
const { startNotification } = require('../converted-heroku/start-notification')
const { switchTransporterTypeFlow } = require('../converted-heroku/transporter')

const transporterShortcutPage = {
  load(ctx) {
    const exampleReference = 'GBN-AG-26-7K8M2S'
    const notification = listedNotificationOf(
      ctx.data,
      ctx.page.content.text,
      exampleReference
    )
    if (!notification) {
      switchTransporterTypeFlow(ctx, 'new')
      console.warn('Transporter example not found, redirected to the home', {
        journeyId: ctx.journey.id,
        pageId: ctx.page.id,
        reference: exampleReference
      })
      return { redirect: addressOfPage(ctx.journey, 'home') }
    }
    startNotification(ctx.data, { sessionKeys: ctx.journey.session })
    Object.assign(
      ctx.data,
      structuredClone(answersOfListedNotification(notification)),
      { notificationReference: notification.reference, transporter: null }
    )
    switchTransporterTypeFlow(ctx, 'new')
    console.info('Transporter example loaded', {
      journeyId: ctx.journey.id,
      pageId: ctx.page.id,
      reference: notification.reference
    })
    return { redirect: addressOfPage(ctx.journey, 'notification-hub') }
  }
}

module.exports = { transporterShortcutPage }
