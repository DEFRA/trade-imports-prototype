const commodities = require('./commodities')
const {
  isIdentificationComplete,
  meetsIdentifierMinimum
} = require('./identification-entries')
const { dateOfText, dayMonthNameYear } = require('./real-date')

/**
 * Today as the declaration shows it: day, month name and year.
 */
const declarationDate = (now = new Date()) => dayMonthNameYear(now)

/**
 * What the importer still has to do after submitting: attach the ITAHC when
 * none is attached, and complete the animal identification when it is needed
 * and the minimum is met.
 */
function outstandingFollowUps(data, identificationOptions) {
  const itahcDocumentType = 'itahc'
  const hasItahc = (data.uploadedDocuments ?? []).some(
    ({ documentType }) => documentType === itahcDocumentType
  )
  const identificationOutstanding =
    meetsIdentifierMinimum(data, identificationOptions) &&
    !isIdentificationComplete(data, identificationOptions)
  return [
    ...(hasItahc ? [] : ['attachItahc']),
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

function snapshotOf(data) {
  const snapshot = JSON.parse(JSON.stringify(data))
  delete snapshot.errorList
  delete snapshot.errors
  delete snapshot.contactAddressSuccessMessage
  delete snapshot.commoditySearch
  return snapshot
}

function quantityOf(data, words) {
  if (commodities.hasGerminalProductsOnly(data)) {
    return {
      categoryLabel: words.record.categoryGerminal,
      quantityLabel: words.record.quantityLabelGerminal,
      total: commodities.totalNumberOfPackages(data)
    }
  }
  return {
    categoryLabel: words.record.category,
    quantityLabel: words.record.quantityLabel,
    total: commodities.totalNumberOfAnimals(data)
  }
}

function recordOf(data, words, { now, identificationOptions }) {
  const followUps = outstandingFollowUps(data, identificationOptions)
  const { categoryLabel, quantityLabel, total } = quantityOf(data, words)
  const needsAction = followUps.length > 0
  const commodityRows = commodities.chosenCommoditiesOf(data)
  return {
    id: `submitted-${now.getTime()}`,
    reference: data.notificationReference,
    commodities: commodityRows.map(({ code }) => code).join(', '),
    commodityLabel: commodityRows.map(({ name }) => name).join(', '),
    categoryLabel,
    quantityLabel,
    quantityValue: total > 0 ? String(total) : null,
    origin: data.countryOfOrigin || words.notApplicable,
    arrivalDate: arrivalDateOfRecord(data, words),
    statusText: needsAction
      ? words.record.statusActionRequired
      : words.record.statusSubmitted,
    statusTagClass: needsAction ? 'govuk-tag--orange' : 'govuk-tag--green',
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
  submitNotification
}
