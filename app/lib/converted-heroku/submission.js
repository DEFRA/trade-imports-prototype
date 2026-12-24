const commodities = require('./commodities')
const { cardFieldsOfAnswers } = require('./card-fields')
const {
  isIdentificationComplete,
  meetsIdentifierMinimum
} = require('./identification-entries')
const { dateOfText, dayMonthNameYear } = require('./real-date')
const { KEYS_KEPT_ACROSS_NOTIFICATIONS } = require('./start-notification')

const declarationDate = (now = new Date()) => dayMonthNameYear(now)

/**
 * @param {object} data the notification's answers
 * @param {object} [identificationOptions] the options the journey names species and chooses identification fields with
 * @returns {string[]} 'attachCertificate' while no uploaded document has the type itahc or health-certificate, then 'completeIdentification' while the identification meets its minimum and is not complete
 */
function outstandingFollowUps(data, identificationOptions) {
  const certificateDocumentTypes = ['itahc', 'health-certificate']
  const hasCertificate = (data.uploadedDocuments ?? []).some(
    ({ documentType }) => certificateDocumentTypes.includes(documentType)
  )
  const identificationOutstanding =
    meetsIdentifierMinimum(data, identificationOptions) &&
    !isIdentificationComplete(data, identificationOptions)
  return [
    ...(hasCertificate ? [] : ['attachCertificate']),
    ...(identificationOutstanding ? ['completeIdentification'] : [])
  ]
}

const arrivalDateOfRecord = (data, words) => {
  const date = dateOfText(data.arrivalDateAtPort)
  if (date) {
    return dayMonthNameYear(date)
  }
  return data.arrivalDateAtPort || words.notApplicable
}

/**
 * A copy of the notification's answers, without the page errors, the search
 * and banner values a page holds while it is shown, and the keys kept across
 * notifications.
 *
 * @param {object} data the journey's session answers
 * @returns {object} the answers without the page errors, those values and the keys kept across notifications
 */
function snapshotOf(data) {
  const snapshot = JSON.parse(JSON.stringify(data))
  delete snapshot.errorList
  delete snapshot.errors
  delete snapshot.contactAddressSuccessMessage
  delete snapshot.commoditySearch
  for (const key of KEYS_KEPT_ACROSS_NOTIFICATIONS) {
    delete snapshot[key]
  }
  return snapshot
}

const recordCardWordsOf = (words) => ({
  notificationTypeNames: {
    'live-animals': words.record.category,
    'germinal-products': words.record.categoryGerminal
  },
  liveAnimalsQuantity: words.record.quantityLabel,
  germinalQuantity: words.record.quantityLabelGerminal,
  notApplicable: words.notApplicable
})

function recordOf(data, words, { now, identificationOptions }) {
  const followUps = outstandingFollowUps(data, identificationOptions)
  const needsAction = followUps.length > 0
  return {
    id: `submitted-${now.getTime()}`,
    reference: data.notificationReference,
    commodities: commodities
      .chosenCommoditiesOf(data)
      .map(({ code }) => code)
      .join(', '),
    ...cardFieldsOfAnswers(data, recordCardWordsOf(words)),
    arrivalDate: arrivalDateOfRecord(data, words),
    statusText: needsAction
      ? words.record.statusActionRequired
      : words.record.statusSubmitted,
    statusTagClass: needsAction ? 'govuk-tag--orange' : 'govuk-tag--green',
    reviewVariant: needsAction ? 'action-required' : 'submitted',
    submittedAt: now.toISOString(),
    snapshot: snapshotOf(data)
  }
}

/**
 * Records the declared notification as submitted: replaces a record with the
 * same reference, removes the draft with that reference and clears the
 * notification status.
 */
function submitNotification(
  ctx,
  words,
  { now = new Date(), identificationOptions } = {}
) {
  const { data } = ctx
  data.declarationConfirmedAt = declarationDate(now)
  const record = recordOf(data, words, { now, identificationOptions })
  const others = (data.submittedNotifications ?? []).filter(
    ({ reference }) => reference !== record.reference
  )
  data.submittedNotifications = [record, ...others]
  data.draftNotifications = (data.draftNotifications ?? []).filter(
    ({ reference }) => reference !== record.reference
  )
  delete data.notificationStatus
  console.info('Notification submitted', {
    journeyId: ctx.journey.id,
    notificationReference: record.reference,
    submittedId: record.id
  })
}

module.exports = {
  declarationDate,
  outstandingFollowUps,
  snapshotOf,
  submitNotification
}
