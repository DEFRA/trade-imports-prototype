const { readHerokuOnlyData } = require('../converted-heroku/heroku-only-data')

const REFERENCE_FORMAT = /^GBN-[A-Z]{2}-\d{2}-[A-Z0-9]+$/i
const REFERENCE_CODE_LENGTH = 6

const referenceOf = (notification) => String(notification.reference).trim()

const referencesInUse = (data) =>
  new Set([
    ...readHerokuOnlyData('dashboard-notifications').notifications.map(
      referenceOf
    ),
    ...Object.values(readHerokuOnlyData('dashboard-notification-examples')).map(
      referenceOf
    ),
    ...(data.draftNotifications ?? []).map(referenceOf),
    ...(data.submittedNotifications ?? []).map(referenceOf)
  ])

const randomCode = () =>
  Math.random()
    .toString(36)
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, '')
    .padEnd(REFERENCE_CODE_LENGTH, '0')
    .slice(0, REFERENCE_CODE_LENGTH)

const newDraftReference = (data) => {
  const inUse = referencesInUse(data)
  const prefix = 'GBN-AG-26-'
  let reference = `${prefix}${randomCode()}`
  while (inUse.has(reference)) {
    reference = `${prefix}${randomCode()}`
  }
  return reference
}

/**
 * Gives the session a draft notification reference in the root version's
 * format when it has none, and keeps one it already has.
 */
function ensureDraftReference(data) {
  const kept = String(data.notificationReference ?? '').trim()
  if (!REFERENCE_FORMAT.test(kept)) {
    data.notificationReference = newDraftReference(data)
  }
}

module.exports = { ensureDraftReference }
