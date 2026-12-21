const {
  dashboardNotificationExample,
  readHerokuOnlyData
} = require('./heroku-only-data')
const { dayMonthNameYear } = require('./real-date')

const ACTION_REQUIRED_POSITIONS = new Set([2, 8, 14, 20])
const STATUS_CHANGES_BY_POSITION = {
  4: 'needs-inspection',
  7: 'passed-inspection',
  11: 'delayed'
}
const INSPECTION_POSITIONS = new Set([5, 10, 16, 17, 22, 23])
const KEEPS_VARIANT = ['draft', 'submission-complete']

const startOfDay = (date) =>
  new Date(date.getFullYear(), date.getMonth(), date.getDate())

const daysFrom = (date, days) => {
  const day = startOfDay(date)
  day.setDate(day.getDate() + days)
  return day
}

const slashedDateOf = (date) =>
  [date.getDate(), date.getMonth() + 1]
    .map((part) => String(part).padStart(2, '0'))
    .concat(date.getFullYear())
    .join('/')

function datesOf(variant, position, today, arrivalOffset) {
  const arrival = daysFrom(today, arrivalOffset)
  if (variant === 'draft') {
    return {
      arrivalDate: dayMonthNameYear(arrival),
      dateCreated: dayMonthNameYear(daysFrom(today, -3 - position)),
      documentDateOfIssue: slashedDateOf(daysFrom(today, -5 - position))
    }
  }
  const submittedOffset = Math.min(arrivalOffset - 4, -1 - (position % 5))
  return {
    arrivalDate: dayMonthNameYear(arrival),
    dateSubmitted: dayMonthNameYear(daysFrom(today, submittedOffset)),
    documentDateOfIssue: slashedDateOf(daysFrom(today, submittedOffset - 2))
  }
}

function withDates(notifications, today) {
  const arrivalDayOffsets = {
    'submission-complete': [-15, -18, -22, -27, -33, -40, -48, -57, -67, -78],
    submitted: [3, 9, -4, 16, -10, 24],
    'action-required': [5, 12, -2, 19],
    draft: [14, 21, 30, 42],
    amend: [8, 17, 26]
  }
  const countsByVariant = {}
  return notifications.map((notification) => {
    const variant = notification.isAmend ? 'amend' : notification.reviewVariant
    const offsets = arrivalDayOffsets[variant]
    const position = countsByVariant[variant] ?? 0
    countsByVariant[variant] = position + 1
    const overflow = Math.max(0, position - (offsets.length - 1))
    const direction = variant === 'submission-complete' ? -1 : 1
    const arrivalOffset =
      offsets[Math.min(position, offsets.length - 1)] + overflow * 7 * direction
    return {
      ...notification,
      ...datesOf(variant, position, today, arrivalOffset),
      arrivalDateDisplay: slashedDateOf(daysFrom(today, arrivalOffset))
    }
  })
}

function variantOf(reviewVariant, position, statusChange) {
  if (KEEPS_VARIANT.includes(reviewVariant)) {
    return reviewVariant
  }
  if (ACTION_REQUIRED_POSITIONS.has(position)) {
    return 'action-required'
  }
  if (statusChange === 'passed-inspection') {
    return 'submission-complete'
  }
  if (statusChange === 'needs-inspection') {
    return 'submitted'
  }
  return INSPECTION_POSITIONS.has(position) ? 'submitted' : reviewVariant
}

function demoOutcomeAt(position, reviewVariant) {
  const statusChange = STATUS_CHANGES_BY_POSITION[position] ?? null
  const isActionRequiredPosition = ACTION_REQUIRED_POSITIONS.has(position)
  return {
    variant: variantOf(reviewVariant, position, statusChange),
    isDelayed:
      !KEEPS_VARIANT.includes(reviewVariant) &&
      !isActionRequiredPosition &&
      statusChange === 'delayed',
    statusChange,
    chosenForInspection:
      INSPECTION_POSITIONS.has(position) && !isActionRequiredPosition
  }
}

function withDemoOutcomes(notifications, words) {
  return notifications.map((notification, position) => {
    const { variant, isDelayed, statusChange, chosenForInspection } =
      demoOutcomeAt(position, notification.reviewVariant)
    const needsAction = variant === 'action-required' && !isDelayed
    const errorMessage = needsAction
      ? (notification.errorMessage ?? words.missingCertificate)
      : isDelayed
        ? (notification.errorMessage ?? words.delayed)
        : null
    return {
      ...notification,
      reviewVariant: variant,
      cardVariant: errorMessage ? 'error' : 'default',
      errorMessage,
      needsAction,
      hasStatusChange: Boolean(statusChange),
      statusChangeCategory: statusChange,
      chosenForInspection
    }
  })
}

function exampleNotifications(words, today = new Date()) {
  const examples = [
    ...readHerokuOnlyData('dashboard-notifications').notifications,
    ...readHerokuOnlyData('dashboard-notifications-testing3')
  ]
  return withDemoOutcomes(withDates(examples, today), words)
}

const isOfNotificationType = (notification, notificationTypeName) =>
  notification.categoryLabel.toLowerCase() ===
  notificationTypeName.toLowerCase()

/**
 * The example notifications not deleted in this session's data, in list
 * order, those of the notification type named when one is given.
 *
 * @param {object} data the journey's session answers
 * @param {object} words the journey's dashboard words
 * @param {string} [notificationTypeName] the type's name, from the journey's notificationTypeNames
 * @returns {Array<object>}
 */
function listedExamples(data, words, notificationTypeName) {
  const deleted = data.deletedNotificationReferences ?? []
  return exampleNotifications(words).filter(
    (notification) =>
      (!notificationTypeName ||
        isOfNotificationType(notification, notificationTypeName)) &&
      !deleted.includes(notification.reference)
  )
}

/**
 * The listed example notification of the reference given. Nothing when no
 * listed example has that reference.
 *
 * @param {object} data the journey's session answers
 * @param {object} words the journey's dashboard words
 * @param {string} reference a notification reference
 * @returns {object|undefined}
 */
const exampleByReference = (data, words, reference) =>
  listedExamples(data, words).find(
    (notification) => notification.reference === reference
  )

/**
 * The listed example notification of the reference given: its reference,
 * review variant, dates and its notification answers. Nothing when no listed
 * example has that reference, or when that example is being amended.
 *
 * @param {object} data the journey's session answers
 * @param {object} words the journey's dashboard words
 * @param {string} reference a notification reference
 * @returns {object|undefined}
 */
function exampleRecordOf(data, words, reference) {
  const example = exampleByReference(data, words, reference)
  if (!example || example.isAmend) {
    return undefined
  }
  return {
    reference: example.reference,
    variant: example.reviewVariant,
    dateCreated: example.dateCreated,
    dateSubmitted: example.dateSubmitted,
    answers: dashboardNotificationExample(example)
  }
}

module.exports = { listedExamples, exampleByReference, exampleRecordOf }
