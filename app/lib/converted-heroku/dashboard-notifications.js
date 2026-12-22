const { cardFieldsOfAnswers } = require('./card-fields')
const { dashboardNotificationExample } = require('./heroku-only-data')
const { exampleNotifications } = require('./notification-examples')
const { maySaveDraft } = require('./notification-mode')
const { dateOfText, dayMonthNameYear, slashedDateOf } = require('./real-date')
const { snapshotOf } = require('./submission')

const QUIET_DEMO_OUTCOME = {
  cardVariant: 'default',
  errorMessage: null,
  needsAction: false,
  hasStatusChange: false,
  statusChangeCategory: null,
  chosenForInspection: false
}

const arrivalDatesOf = (answers, words) => {
  const arrival = dateOfText(answers.arrivalDateAtPort)
  return arrival
    ? {
        arrivalDate: dayMonthNameYear(arrival),
        arrivalDateDisplay: slashedDateOf(arrival)
      }
    : {
        arrivalDate: words.notApplicable,
        arrivalDateDisplay: words.notApplicable
      }
}

const cardPartiesAndArrivalOf = (answers, words) => ({
  consignee: answers.consigneeAddress?.name ?? null,
  consignor: answers.consignorAddress?.name ?? null,
  ...arrivalDatesOf(answers, words)
})

/**
 * The card fields of a notification's answers: its type, category,
 * commodities, quantity, origin, consignee, consignor and arrival, with no
 * demo outcome.
 *
 * @param {object} answers a notification's answers
 * @param {object} pageWords the page's words, with the journey's dashboard words and notification type names
 * @returns {object}
 */
function cardOfAnswers(answers, pageWords) {
  return {
    ...cardFieldsOfAnswers(answers, {
      ...pageWords.dashboard,
      notificationTypeNames: pageWords.notificationTypeNames
    }),
    ...cardPartiesAndArrivalOf(answers, pageWords.dashboard),
    ...QUIET_DEMO_OUTCOME
  }
}

const draftCardOf = (draft, pageWords) => ({
  ...cardOfAnswers(draft.snapshot, pageWords),
  reference: draft.reference,
  reviewVariant: 'draft',
  isAmend: false,
  dateCreated: dayMonthNameYear(new Date(draft.createdAt)),
  answers: draft.snapshot
})

const recordedCardFieldsOf = ({
  notificationType,
  categoryLabel,
  commodityLabel,
  quantityLabel,
  quantityValue,
  origin
}) => ({
  notificationType,
  categoryLabel,
  commodityLabel,
  quantityLabel,
  quantityValue,
  origin
})

function submittedCardOf(submitted, pageWords) {
  const needsAction = submitted.reviewVariant === 'action-required'
  return {
    ...recordedCardFieldsOf(submitted),
    ...cardPartiesAndArrivalOf(submitted.snapshot, pageWords.dashboard),
    ...QUIET_DEMO_OUTCOME,
    reference: submitted.reference,
    reviewVariant: submitted.reviewVariant,
    isAmend: false,
    dateSubmitted: dayMonthNameYear(new Date(submitted.submittedAt)),
    answers: submitted.snapshot,
    ...(needsAction && {
      cardVariant: 'error',
      errorMessage: pageWords.dashboard.missingCertificate,
      needsAction: true
    })
  }
}

const isOfNotificationType = (notification, notificationType) =>
  notification.notificationType === notificationType

/**
 * The notifications the dashboards list, in order: the visitor's drafts, then
 * the notifications they submitted, then the examples, leaving out every
 * notification deleted in this session, and only those of the notification
 * type given when one is.
 *
 * @param {object} data the journey's session answers
 * @param {object} pageWords the page's words, with the journey's dashboard words and notification type names
 * @param {string} [notificationType] a notification type id, such as live-animals
 * @returns {Array<object>}
 */
function listedNotifications(data, pageWords, notificationType) {
  const deleted = data.deletedNotificationReferences ?? []
  return [
    ...(data.draftNotifications ?? []).map((draft) =>
      draftCardOf(draft, pageWords)
    ),
    ...(data.submittedNotifications ?? []).map((submitted) =>
      submittedCardOf(submitted, pageWords)
    ),
    ...exampleNotifications(pageWords.dashboard)
  ].filter(
    (notification) =>
      (!notificationType ||
        isOfNotificationType(notification, notificationType)) &&
      !deleted.includes(notification.reference)
  )
}

/**
 * The first listed notification of the reference given. Nothing when no
 * listed notification has that reference.
 *
 * @param {object} data the journey's session answers
 * @param {object} pageWords the page's words, as listedNotifications takes them
 * @param {string} reference a notification reference
 * @returns {object|undefined}
 */
const listedNotificationOf = (data, pageWords, reference) =>
  listedNotifications(data, pageWords).find(
    (notification) => notification.reference === reference
  )

/**
 * A listed notification's answers: the visitor's own as they saved or
 * submitted them, or an example's.
 *
 * @param {object} notification a notification listedNotifications gives
 * @returns {object}
 */
const answersOfListedNotification = (notification) =>
  notification.answers ?? dashboardNotificationExample(notification)

/**
 * The record of the listed notification of the reference given: its
 * reference, review variant, dates and answers. Nothing when no listed
 * notification has that reference, or when that notification is being
 * amended.
 *
 * @param {object} data the journey's session answers
 * @param {object} pageWords the page's words, as listedNotifications takes them
 * @param {string} reference a notification reference
 * @returns {object|undefined}
 */
function listedNotificationRecordOf(data, pageWords, reference) {
  const notification = listedNotificationOf(data, pageWords, reference)
  if (!notification || notification.isAmend) {
    return undefined
  }
  return {
    reference: notification.reference,
    variant: notification.reviewVariant,
    dateCreated: notification.dateCreated,
    dateSubmitted: notification.dateSubmitted,
    answers: answersOfListedNotification(notification)
  }
}

/**
 * Saves the visitor's notification as a draft under its reference, first in
 * the drafts, replacing a draft of the same reference and keeping when that
 * draft was created. Saves nothing while a template is being made or a
 * notification amended.
 *
 * @param {object} ctx the hook context, whose data holds a notification reference
 * @param {{ now?: Date }} [options] when a new draft is created, today by default
 */
function saveDraftNotification(ctx, { now = new Date() } = {}) {
  const { data } = ctx
  const reference = data.notificationReference
  const logDetails = {
    journeyId: ctx.journey.id,
    pageId: ctx.page.id,
    reference
  }
  if (!maySaveDraft(data)) {
    console.info(
      'Draft not saved while making a template or amending',
      logDetails
    )
    return
  }
  const drafts = data.draftNotifications ?? []
  const earlier = drafts.find((draft) => draft.reference === reference)
  data.draftNotifications = [
    {
      reference,
      createdAt: earlier?.createdAt ?? now.toISOString(),
      snapshot: snapshotOf(data)
    },
    ...drafts.filter((draft) => draft.reference !== reference)
  ]
  console.info('Draft notification saved', logDetails)
}

module.exports = {
  listedNotifications,
  listedNotificationOf,
  listedNotificationRecordOf,
  answersOfListedNotification,
  cardOfAnswers,
  saveDraftNotification
}
