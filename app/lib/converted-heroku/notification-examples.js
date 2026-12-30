const { quantityLabelOf } = require('./card-fields')
const { readHerokuOnlyData } = require('./heroku-only-data')
const { notificationTypeOfCategoryLabel } = require('./notification-types')
const { dayMonthNameYear, slashedDateOf } = require('./real-date')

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

const withTypesAndQuantityLabels = (notifications, words) =>
  notifications.map((notification) => {
    const notificationType = notificationTypeOfCategoryLabel(
      notification.categoryLabel
    )
    return {
      ...notification,
      notificationType,
      quantityLabel: quantityLabelOf(notificationType, words)
    }
  })

const storedExamples = () => [
  ...readHerokuOnlyData('dashboard-notifications').notifications,
  ...readHerokuOnlyData('dashboard-notifications-testing3')
]

const examplesInReferenceFormat = (referenceFormat) => {
  const examples = storedExamples()
  return referenceFormat
    ? examples.map((example, position) => ({
        ...example,
        reference: referenceFormat.exampleReferenceOf(
          example.reference,
          position
        )
      }))
    : examples
}

/**
 * The reference of every example notification in list order, in the
 * reference format given, or as stored when no format is given.
 *
 * @param {object} [referenceFormat] a format draft-reference exports
 * @returns {Array<string>}
 */
const exampleReferencesIn = (referenceFormat) =>
  examplesInReferenceFormat(referenceFormat).map(({ reference }) => reference)

/**
 * Every example notification in list order, dated from today, with its
 * reference in the reference format given, or as stored when no format is
 * given, its notification type, the quantity label of that type and its demo
 * outcome: its review variant, card variant, error message and whether it
 * needs action, changed status or was chosen for inspection.
 *
 * @param {object} words the journey's dashboard words
 * @param {object} [options]
 * @param {object} [options.referenceFormat] a format draft-reference exports
 * @param {Date} [options.today]
 * @returns {Array<object>}
 */
function exampleNotifications(
  words,
  { referenceFormat, today = new Date() } = {}
) {
  const examples = examplesInReferenceFormat(referenceFormat)
  return withDemoOutcomes(
    withDates(withTypesAndQuantityLabels(examples, words), today),
    words
  )
}

module.exports = { exampleNotifications, exampleReferencesIn }
