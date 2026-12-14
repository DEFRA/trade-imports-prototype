const escapeRegExp = (text) => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')

const SET_BASE = 'set-base'
const NOTIFICATION = 'notification'
const NOTIFICATION_PAGE = 'notification-page'
const NOTIFICATIONS_SEGMENT = '/notifications/'

const notificationPathOf = (overlay, journeyId) =>
  `${overlay.setBase}${NOTIFICATIONS_SEGMENT}${journeyId}`

const notificationPathPattern = (setBase, tail) =>
  new RegExp(`^${escapeRegExp(setBase)}${NOTIFICATIONS_SEGMENT}([^/]+)${tail}$`)

const notificationPagePathOf = (overlay, journeyId, slug) =>
  `${notificationPathOf(overlay, journeyId)}/${slug}`

const notificationPageOf = (overlay, requestPath) => {
  const match = notificationPathPattern(overlay.setBase, '/(.+)').exec(
    requestPath
  )
  return match ? { journeyId: match[1], slug: match[2] } : null
}

const locationOf = ({ location, slug }) =>
  location ?? (slug === '' ? SET_BASE : NOTIFICATION_PAGE)

/**
 * The real path a page is served at: the set base for a page with an empty
 * slug, the notification's own path for a page located at the notification,
 * and the notification page path for every other page.
 */
const servedPathOf = (overlay, journeyId, page) => {
  const location = locationOf(page)
  if (location === SET_BASE) {
    return overlay.setBase
  }
  return location === NOTIFICATION
    ? notificationPathOf(overlay, journeyId)
    : notificationPagePathOf(overlay, journeyId, page.slug)
}

/**
 * The location of a path outside the notification pages, as
 * `{ location, journeyId }`: the set base (no journey id), or a
 * notification's own path. Null for any other path.
 */
const outsideLocationOf = (overlay, requestPath) => {
  if (requestPath === overlay.setBase) {
    return { location: SET_BASE }
  }
  const match = notificationPathPattern(overlay.setBase, '').exec(requestPath)
  return match ? { location: NOTIFICATION, journeyId: match[1] } : null
}

module.exports = {
  notificationPathOf,
  notificationPagePathOf,
  notificationPageOf,
  locationOf,
  servedPathOf,
  outsideLocationOf
}
