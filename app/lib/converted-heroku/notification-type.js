const { chooseSpecies } = require('./commodities')
const { isNotificationType } = require('./notification-types')
const { ensureDraftReference } = require('./draft-reference')
const { addressOfPage } = require('./journey-pages')
const { errorListOf, refusal } = require('./page-errors')
const { listedAnswer } = require('./posted-values')
const { startNotification } = require('./start-notification')

const CREATE_NOTIFICATION_ROUTE = 'create-notification'

const startedLogOf = (journey, req, details) => ({
  journeyId: journey.id,
  route: CREATE_NOTIFICATION_ROUTE,
  reference: req.session.data.notificationReference,
  ...details
})

function logStart(
  journey,
  req,
  { requestedNotificationType, notificationType }
) {
  if (requestedNotificationType && !notificationType) {
    console.warn(
      'Unknown notification type, notification started with no type',
      startedLogOf(journey, req, { requestedNotificationType })
    )
    return
  }
  const details = notificationType ? { type: notificationType } : {}
  console.info('Notification started', startedLogOf(journey, req, details))
}

function createNotification(journey) {
  return (req, res) => {
    const requestedNotificationType = String(req.query.category ?? '')
    const notificationType = isNotificationType(requestedNotificationType)
      ? requestedNotificationType
      : null
    startNotification(req.session.data, {
      sessionKeys: journey.session,
      notificationType,
      startedFromCategoryDashboard: notificationType !== null
    })
    ensureDraftReference(req.session.data)
    logStart(journey, req, { requestedNotificationType, notificationType })
    res.redirect(
      addressOfPage(
        journey,
        notificationType ? 'origin-of-the-import' : 'notification-type'
      )
    )
  }
}

const notificationTypePage = {
  getOnError: true,

  get(ctx, model) {
    const errors = model.errors ?? {}
    const selectedType =
      model.values?.notificationType ?? ctx.data.notificationType
    Object.assign(model, {
      errors,
      errorList: errorListOf(errors),
      notificationTypeItems: ctx.page.content.text.options.map(
        ({ value, text }) => ({ value, text, checked: selectedType === value })
      )
    })
  },

  validate(ctx) {
    const { options, errors } = ctx.page.content.text
    const notificationType = listedAnswer(ctx, {
      field: 'notificationType',
      options
    })
    if (notificationType) {
      return { ok: true, value: { notificationType } }
    }
    return refusal({
      values: {},
      errors: {
        notificationType: {
          text: errors.notificationType,
          href: '#notificationType'
        }
      }
    })
  },

  process(ctx, { notificationType }) {
    const previousType = ctx.data.notificationType
    if (previousType && previousType !== notificationType) {
      chooseSpecies(ctx.data, [])
      console.info('Notification type changed, chosen commodities cleared', {
        journeyId: ctx.journey.id,
        pageId: ctx.page.id,
        previousType,
        notificationType,
        reference: ctx.data.notificationReference
      })
    }
    ctx.data.notificationType = notificationType
    ctx.data.startedFromCategoryDashboard = false
  },

  routes(router, journey) {
    const routePath = `${journey.basePath}/${CREATE_NOTIFICATION_ROUTE}`
    router.get(routePath, createNotification(journey))
    return { CREATE_NOTIFICATION: routePath }
  }
}

module.exports = { notificationTypePage }
