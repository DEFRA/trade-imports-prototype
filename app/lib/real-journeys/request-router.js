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

const routeRequest = ({ path: requestPath, overlays, currentOverlayId }) => {
  const owner = overlayOwningSetBase(overlays, requestPath)
  if (owner) {
    return { overlay: owner, via: 'set-base' }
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
