const { readHerokuOnlyData } = require('./heroku-only-data')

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

const randomCode = () => {
  const codeLength = 6
  return Math.random()
    .toString(36)
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, '')
    .padEnd(codeLength, '0')
    .slice(0, codeLength)
}

const randomSequence = () => {
  const firstSequence = 7000000
  const sequenceCount = 3000000
  return firstSequence + Math.floor(Math.random() * sequenceCount)
}

const chedTypeOf = (notificationType) =>
  notificationType === 'germinal-products' ? 'CHEDP' : 'CHEDA'

/**
 * The GBN format: `GBN-AG-26-` and a random code. `source` matches a
 * reference in it, and `maskReplacement` replaces each match of `source`.
 */
const GBN_REFERENCE_FORMAT = {
  source: 'GBN-[A-Z]{2}-\\d{2}-[A-Z0-9]+',
  maskReplacement: 'GBN-XX-00-XXXXXX',
  carriesNotificationType: false,
  draw: () => `GBN-AG-26-${randomCode()}`
}

/**
 * The CHED format: `GB.2026.`, a 7 digit sequence, then ` - CHEDP` for
 * germinal products, else ` - CHEDA`. `source` matches a reference in it and
 * captures its type suffix, and `maskReplacement` replaces each match of
 * `source`.
 */
const CHED_REFERENCE_FORMAT = {
  source: 'GB\\.\\d{4}\\.\\d{7}(\\s*-\\s*[A-Z0-9]+)',
  maskReplacement: 'GB.0000.0000000$1',
  carriesNotificationType: true,
  draw: (data) =>
    `GB.2026.${randomSequence()} - ${chedTypeOf(data.notificationType)}`
}

const isInFormat = (reference, format) =>
  new RegExp(`^${format.source}$`, 'i').test(reference)

const newDraftReference = (data, format) => {
  const inUse = referencesInUse(data)
  let reference = format.draw(data)
  while (inUse.has(reference)) {
    reference = format.draw(data)
  }
  return reference
}

/**
 * Makes the session's draft notification reference match format: keeps one
 * already in it, and otherwise writes a new reference in it, one no draft,
 * submitted or listed notification has.
 *
 * @param {object} data the session data
 * @param {object} [options]
 * @param {object} [options.format] a format draft-reference exports; the GBN
 *   format when not given
 */
function matchDraftReferenceToFormat(
  data,
  { format = GBN_REFERENCE_FORMAT } = {}
) {
  const currentReference = String(data.notificationReference ?? '').trim()
  if (isInFormat(currentReference, format)) {
    return
  }
  data.notificationReference = newDraftReference(data, format)
}

module.exports = {
  GBN_REFERENCE_FORMAT,
  CHED_REFERENCE_FORMAT,
  matchDraftReferenceToFormat
}
