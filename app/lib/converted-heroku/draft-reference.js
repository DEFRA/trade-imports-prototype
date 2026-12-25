const { readHerokuOnlyData } = require('./heroku-only-data')
const { exampleReferencesIn } = require('./notification-examples')

const referenceOf = (notification) => String(notification.reference).trim()

const referencesInUse = (data, format) =>
  new Set([
    ...exampleReferencesIn(format),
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
 * reference in it, `maskReplacement` replaces each match of `source`, and
 * `exampleReferenceOf` gives an example notification its stored reference.
 */
const GBN_REFERENCE_FORMAT = {
  source: 'GBN-[A-Z]{2}-\\d{2}-[A-Z0-9]+',
  maskReplacement: 'GBN-XX-00-XXXXXX',
  carriesNotificationType: false,
  draw: () => `GBN-AG-26-${randomCode()}`,
  exampleReferenceOf: (storedReference) => storedReference
}

/**
 * The CHED format: `GB.2026.`, a 7 digit sequence, then ` - CHEDP` for
 * germinal products, else ` - CHEDA`. `source` matches a reference in it and
 * captures its type suffix, and `maskReplacement` replaces each match of
 * `source`. `exampleReferenceOf` gives an example notification, from its
 * position in the list of examples, the sequence 7963913 plus that position,
 * with ` - CHEDP` when its stored reference starts `GBN-GP-`, else ` - CHEDA`.
 */
const CHED_REFERENCE_FORMAT = {
  source: 'GB\\.\\d{4}\\.\\d{7}(\\s*-\\s*[A-Z0-9]+)',
  maskReplacement: 'GB.0000.0000000$1',
  carriesNotificationType: true,
  draw: (data) =>
    `GB.2026.${randomSequence()} - ${chedTypeOf(data.notificationType)}`,
  exampleReferenceOf: (storedReference, position) => {
    const firstExampleSequence = 7963913
    const type = /^GBN-GP-/i.test(storedReference) ? 'CHEDP' : 'CHEDA'
    return `GB.2026.${firstExampleSequence + position} - ${type}`
  }
}

/**
 * Whether the reference is in the format.
 *
 * @param {string} reference a notification reference
 * @param {object} format a format draft-reference exports
 * @returns {boolean}
 */
const isReferenceInFormat = (reference, format) =>
  new RegExp(`^${format.source}$`, 'i').test(reference)

const newDraftReference = (data, format) => {
  const inUse = referencesInUse(data, format)
  let reference = format.draw(data)
  while (inUse.has(reference)) {
    reference = format.draw(data)
  }
  return reference
}

const REFERENCE_DRAWN_BEFORE_TYPE_KEY = 'referenceDrawnBeforeType'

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
  if (isReferenceInFormat(currentReference, format)) {
    return
  }
  data.notificationReference = newDraftReference(data, format)
}

/**
 * Records the session's draft notification reference as the one drawn
 * before the type, when format carries the notification type, the
 * notification has no type and it has a reference.
 *
 * @param {object} data the session data
 * @param {object} [options]
 * @param {object} [options.format] a format draft-reference exports; the GBN
 *   format when not given
 */
function recordReferenceDrawnBeforeType(
  data,
  { format = GBN_REFERENCE_FORMAT } = {}
) {
  if (
    format.carriesNotificationType &&
    !data.notificationType &&
    data.notificationReference
  ) {
    data[REFERENCE_DRAWN_BEFORE_TYPE_KEY] = data.notificationReference
  }
}

/**
 * Whether the session's draft notification reference is the one drawn, in
 * a format that carries the notification type, before the notification had
 * a type.
 *
 * @param {object} data the session data
 * @returns {boolean}
 */
const isReferenceDrawnBeforeType = (data) =>
  Boolean(data.notificationReference) &&
  data.notificationReference === data[REFERENCE_DRAWN_BEFORE_TYPE_KEY]

module.exports = {
  GBN_REFERENCE_FORMAT,
  CHED_REFERENCE_FORMAT,
  REFERENCE_DRAWN_BEFORE_TYPE_KEY,
  isReferenceInFormat,
  isReferenceDrawnBeforeType,
  matchDraftReferenceToFormat,
  recordReferenceDrawnBeforeType
}
