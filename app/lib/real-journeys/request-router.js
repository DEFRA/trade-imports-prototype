const { notificationPageOf } = require('./notification-path')

const ROOT_PATHS = [
  '/auth',
  '/public',
  '/health',
  '/favicon.ico',
  '/stub-upload-and-scan'
]

const isUnder = (requestPath, prefix) =>
  requestPath === prefix || requestPath.startsWith(`${prefix}/`)

const overlayOwningSetBase = (overlays, requestPath) =>
  overlays.find((overlay) => isUnder(requestPath, overlay.setBase))

const isRootPath = (requestPath) =>
  ROOT_PATHS.some((prefix) => isUnder(requestPath, prefix))

const ownPageRoute = ({ owner, requestPath, ownPages }) => {
  const requested = notificationPageOf(owner, requestPath)
  if (!requested) {
    return null
  }
  const { journeyId, slug: remainder } = requested
  const { taken, added } = ownPages(owner)
  const takenPage = taken.find(({ slug }) => slug === remainder)
  if (takenPage) {
    return { overlay: owner, via: 'taken-page', page: takenPage, journeyId }
  }
  const addedPage = added.find(({ id }) => id === remainder)
  return addedPage
    ? { overlay: owner, via: 'new-page', page: addedPage, journeyId }
    : null
}

const routeRequest = ({
  path: requestPath,
  overlays,
  currentOverlayId,
  ownPages = () => ({ taken: [], added: [] })
}) => {
  const owner = overlayOwningSetBase(overlays, requestPath)
  if (owner) {
    return (
      ownPageRoute({ owner, requestPath, ownPages }) ?? {
        overlay: owner,
        via: 'set-base'
      }
    )
  }
  if (!isRootPath(requestPath) || overlays.length === 0) {
    return null
  }
  const current = overlays.find((overlay) => overlay.id === currentOverlayId)
  return current
    ? { overlay: current, via: 'current-overlay' }
    : { overlay: overlays[0], via: 'first-overlay' }
}

module.exports = { routeRequest }
