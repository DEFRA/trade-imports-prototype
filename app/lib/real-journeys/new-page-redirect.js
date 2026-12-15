const {
  notificationPagePathOf,
  notificationPageOf,
  notificationPathOf
} = require('./notification-path')

const staysInNotification = (overlay, journeyId, location) =>
  Boolean(location) &&
  location.startsWith(`${notificationPathOf(overlay, journeyId)}/`)

/**
 * Where a real 302 after a POST goes. When the POST was on the page a new
 * page follows, and the 302 stays in the same notification, the participant
 * goes to the new page first and the real target is held. Otherwise the 302
 * is left as the real app sent it.
 */
const redirectForNewPage = ({ overlay, added, method, path, location }) => {
  const posted = notificationPageOf(overlay, path)
  if (method !== 'POST' || !posted) {
    return null
  }
  const { journeyId } = posted
  const newPage = added.find(({ afterSlug }) => posted.slug === afterSlug)
  if (!newPage || !staysInNotification(overlay, journeyId, location)) {
    return null
  }
  return {
    journeyId,
    newPage,
    heldTarget: location,
    location: notificationPagePathOf(overlay, journeyId, newPage.id)
  }
}

/**
 * Where a POST on a new page goes when another new page follows it: that
 * page, with the real target still held. Null when no new page follows.
 */
const redirectAfterNewPage = ({ overlay, added, newPage, journeyId }) => {
  const following = added.find(({ after }) => after === newPage.id)
  return following
    ? {
        following,
        location: notificationPagePathOf(overlay, journeyId, following.id)
      }
    : null
}

module.exports = { redirectForNewPage, redirectAfterNewPage }
