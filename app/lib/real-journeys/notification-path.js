const escapeRegExp = (text) => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')

const notificationPathOf = (overlay, journeyId) =>
  `${overlay.setBase}/notifications/${journeyId}`

const notificationPagePathOf = (overlay, journeyId, slug) =>
  `${notificationPathOf(overlay, journeyId)}/${slug}`

const notificationPageOf = (overlay, requestPath) => {
  const match = new RegExp(
    `^${escapeRegExp(overlay.setBase)}/notifications/([^/]+)/(.+)$`
  ).exec(requestPath)
  return match ? { journeyId: match[1], slug: match[2] } : null
}

module.exports = {
  notificationPathOf,
  notificationPagePathOf,
  notificationPageOf
}
