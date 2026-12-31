const { chooseSpecies, typeOfChosenSpecies } = require('./commodities')
const { isNotificationType } = require('./notification-types')
const {
  GBN_REFERENCE_FORMAT,
  isReferenceDrawnBeforeType,
  matchDraftReferenceToFormat,
  recordReferenceDrawnBeforeType
} = require('./draft-reference')
const { message } = require('../journey-engine/validation')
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

function createNotification(journey, referenceFormat) {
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
    matchDraftReferenceToFormat(req.session.data, { format: referenceFormat })
    recordReferenceDrawnBeforeType(req.session.data, {
      format: referenceFormat
    })
    logStart(journey, req, { requestedNotificationType, notificationType })
    res.redirect(
      addressOfPage(
        journey,
        notificationType ? 'origin-of-the-import' : 'notification-type'
      )
    )
  }
}

function clearSpeciesChosenForAnotherType(ctx, notificationType) {
  const previousType = typeOfChosenSpecies(ctx.data)
  if (!previousType || previousType === notificationType) {
    return
  }
  chooseSpecies(ctx.data, [])
  console.info('Notification type changed, chosen commodities cleared', {
    journeyId: ctx.journey.id,
    pageId: ctx.page.id,
    previousType,
    notificationType,
    reference: ctx.data.notificationReference
  })
}

function drawReferenceAgainForFirstChosenType(ctx, referenceFormat) {
  const previousReference = ctx.data.notificationReference
  if (!isReferenceDrawnBeforeType(ctx.data)) {
    return
  }
  delete ctx.data.notificationReference
  matchDraftReferenceToFormat(ctx.data, { format: referenceFormat })
  console.info('Draft reference drawn again for the first chosen type', {
    journeyId: ctx.journey.id,
    pageId: ctx.page.id,
    notificationType: ctx.data.notificationType,
    reference: ctx.data.notificationReference,
    previousReference
  })
}

function chooseNotificationType(ctx, notificationType, referenceFormat) {
  clearSpeciesChosenForAnotherType(ctx, notificationType)
  ctx.data.notificationType = notificationType
  ctx.data.startedFromCategoryDashboard = false
  drawReferenceAgainForFirstChosenType(ctx, referenceFormat)
  matchDraftReferenceToFormat(ctx.data, { format: referenceFormat })
}

const createNotificationRouteOf = (referenceFormat) => (router, journey) => {
  const routePath = `${journey.basePath}/${CREATE_NOTIFICATION_ROUTE}`
  router.get(routePath, createNotification(journey, referenceFormat))
  return { CREATE_NOTIFICATION: routePath }
}

/**
 * The hooks of a notification type page the engine draws as a radios page,
 * whose answer the engine stores as notificationType, writing each
 * notification's draft reference in referenceFormat. The page accepts only
 * one of its own options, and refuses any other answer, blank included, with
 * its required error. Choosing a type
 * for a notification whose reference was drawn, in a format that carries
 * the notification type, before it had a type draws its reference again.
 *
 * @param {object} [options]
 * @param {object} [options.referenceFormat] - the draft reference format, from
 *   draft-reference, of each notification's reference; the GBN format when not
 *   given
 * @returns {object}
 */
const notificationTypeRadiosPageOf = ({
  referenceFormat = GBN_REFERENCE_FORMAT
} = {}) => ({
  validate(ctx) {
    const notificationType = listedAnswer(ctx, {
      field: ctx.page.field,
      options: ctx.page.content.options
    })
    if (notificationType) {
      return { ok: true, value: notificationType }
    }
    return { ok: false, error: message(ctx.page, 'required') }
  },

  process(ctx, notificationType) {
    chooseNotificationType(ctx, notificationType, referenceFormat)
  },

  routes: createNotificationRouteOf(referenceFormat)
})

/**
 * The hooks of a custom notification type page, listing the options of its
 * page file's text, writing each notification's draft reference in
 * referenceFormat. Choosing a type for a notification whose reference was
 * drawn, in a format that carries the notification type, before it had a
 * type draws its reference again.
 *
 * @param {object} [options]
 * @param {object} [options.referenceFormat] - the draft reference format, from
 *   draft-reference, of each notification's reference; the GBN format when not
 *   given
 * @returns {object}
 */
const notificationTypePageOf = ({
  referenceFormat = GBN_REFERENCE_FORMAT
} = {}) => ({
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
    chooseNotificationType(ctx, notificationType, referenceFormat)
  },

  routes: createNotificationRouteOf(referenceFormat)
})

module.exports = { notificationTypePageOf, notificationTypeRadiosPageOf }
