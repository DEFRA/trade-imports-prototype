const fs = require('fs')
const path = require('path')
const { overlaysDirOf, readableInventoryRows } = require('./overlay-pages')
const { notificationPageOf } = require('./notification-path')
const { isRedirectStatus } = require('./real-frontend-request')
const { readRegistry, normalGetBranchesOf } = require('./registry')

const LEDGER_FILE = 'ledger.json'

const ledgerFileOf = (overlay) =>
  path.join(overlaysDirOf(overlay), overlay.id, LEDGER_FILE)

const isRefusedAnswer = ({ method, status }) =>
  method === 'POST' && status >= 400 && status < 500

const isRedirectOnGet = ({ method, status }) =>
  method === 'GET' && isRedirectStatus(status)

const isLedgerResponse = (response) =>
  isRefusedAnswer(response) || isRedirectOnGet(response)

const pageNameOf = (rows, slug) =>
  rows.find((row) => row.slug === slug)?.id ?? slug

const pathOf = (location) => location.split(/[?#]/)[0]

const isNormalBranch = (normalBranches, from, to) =>
  normalBranches.some((branch) => branch.from === from && branch.to === to)

const guardRedirectOf = ({ overlay, rows, normalBranches, from, location }) => {
  const to = location ? notificationPageOf(overlay, pathOf(location)) : null
  if (!to || to.journeyId !== from.journeyId) {
    return null
  }
  const fromName = pageNameOf(rows, from.slug)
  const toName = pageNameOf(rows, to.slug)
  return isNormalBranch(normalBranches, fromName, toName)
    ? null
    : {
        kind: 'guard-redirect',
        page: fromName,
        detail: toName,
        journeyId: from.journeyId
      }
}

/**
 * What the real service's response to a proxied request tells the ledger:
 * a refused answer (a POST answered 4xx), a guard redirect (a GET sent on to
 * another page of the same notification that is not one of the set's normal
 * branches), or null.
 */
const classifyResponse = ({
  overlay,
  rows,
  normalBranches,
  method,
  path: requestPath,
  status,
  location
}) => {
  const from = notificationPageOf(overlay, requestPath)
  if (!from) {
    return null
  }
  if (isRefusedAnswer({ method, status })) {
    return {
      kind: 'refused-answer',
      page: pageNameOf(rows, from.slug),
      detail: '',
      journeyId: from.journeyId
    }
  }
  return guardRedirectOf({ overlay, rows, normalBranches, from, location })
}

const readEntries = (file) =>
  fs.existsSync(file) ? JSON.parse(fs.readFileSync(file, 'utf8')).entries : []

const sameItem = (a, b) =>
  a.kind === b.kind &&
  a.page === b.page &&
  a.detail === b.detail &&
  a.pin === b.pin

const withEvent = (entries, event, now) => {
  const seen = entries.find((entry) => sameItem(entry, event))
  if (!seen) {
    return [...entries, { ...event, count: 1, lastSeen: now }]
  }
  return entries.map((entry) =>
    entry === seen
      ? {
          ...entry,
          count: entry.count + 1,
          lastSeen: now,
          journeyId: event.journeyId
        }
      : entry
  )
}

/** Every entry in the overlay's ledger, at every pin it has run. */
const readLedger = (overlay) => {
  const file = ledgerFileOf(overlay)
  try {
    return readEntries(file)
  } catch (error) {
    console.warn(
      `Overlay ${overlay.id}: could not read its ledger ${file}`,
      error
    )
    return []
  }
}

const logRecordedEvent = (overlay, event, status) => {
  const realStatus = status ? `, real status ${status}` : ''
  const messages =
    event.kind === 'refused-answer' && event.detail
      ? `, messages ${event.detail}`
      : ''
  console.warn(
    `Overlay ${overlay.id} at pin ${overlay.pin}: ledger ${event.kind} on page ${event.page}, notification ${event.journeyId}${realStatus}${messages}`
  )
}

/**
 * Adds one event to the overlay's ledger, counted under the pin the overlay
 * runs, and logs it once. A ledger that cannot be written warns and leaves
 * the request alone.
 */
const recordEvent = (overlay, event, { status } = {}) => {
  logRecordedEvent(overlay, event, status)
  const file = ledgerFileOf(overlay)
  try {
    const entries = withEvent(
      readEntries(file),
      { ...event, pin: overlay.pin },
      new Date().toISOString()
    )
    fs.writeFileSync(file, `${JSON.stringify({ entries }, null, 2)}\n`)
  } catch (error) {
    console.warn(
      `Overlay ${overlay.id}: could not write its ledger ${file}`,
      error
    )
  }
}

/** Records what a proxied response tells the ledger, when it tells it anything. */
const recordResponse = ({
  overlay,
  method,
  path: requestPath,
  status,
  location
}) => {
  if (!isLedgerResponse({ method, status })) {
    return
  }
  const event = classifyResponse({
    overlay,
    rows: readableInventoryRows(overlay).rows ?? [],
    normalBranches: normalGetBranchesOf(
      readRegistry(),
      overlay.frontend,
      overlay.set
    ),
    method,
    path: requestPath,
    status,
    location
  })
  if (event) {
    recordEvent(overlay, event, { status })
  }
}

module.exports = {
  classifyResponse,
  isLedgerResponse,
  readLedger,
  recordEvent,
  recordResponse,
  ledgerFileOf
}
