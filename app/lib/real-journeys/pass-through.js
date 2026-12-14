const {
  createProxyMiddleware,
  fixRequestBody
} = require('http-proxy-middleware')
const { routeRequest } = require('./request-router')
const { redirectAfterSignIn } = require('./sign-in-redirect')
const { ownPagesOf } = require('./overlay-pages')
const { redirectForNewPage } = require('./new-page-redirect')
const { serveOwnPage, sessionEntryOf } = require('./taken-page-handler')

const reloadStoredSession = (req) =>
  new Promise((resolve, reject) => {
    req.session.reload((error) => (error ? reject(error) : resolve()))
  })

const prepareProxiedRequestSession = async (req, overlay) => {
  try {
    await reloadStoredSession(req)
  } catch (error) {
    console.warn(
      `Proxied request ${req.path} for overlay ${overlay.id} found no stored Kit session, so session data starts empty`,
      error
    )
    req.session.data = {}
  }
  req.session.currentOverlayId = overlay.id
}

const rewriteSignInRedirect = (overlay) => (proxyRes, req) => {
  const { location } = proxyRes.headers
  const target = redirectAfterSignIn({ path: req.path, location, overlay })
  if (target !== location) {
    console.log(`Sign-in redirect for overlay ${overlay.id} sent to ${target}`)
    proxyRes.headers.location = target
  }
}

const rewriteNewPageRedirect = (overlay) => (proxyRes, req) => {
  if (req.method !== 'POST' || !proxyRes.headers.location) {
    return
  }
  const redirect = redirectForNewPage({
    overlay,
    added: ownPagesOf(overlay).added,
    method: req.method,
    path: req.path,
    location: proxyRes.headers.location
  })
  if (!redirect) {
    return
  }
  sessionEntryOf(req, overlay, redirect.journeyId).heldTarget =
    redirect.heldTarget
  console.log(
    `Overlay ${overlay.id}: ${req.path} sent notification ${redirect.journeyId} to new page ${redirect.newPage.id} before ${redirect.heldTarget}`
  )
  proxyRes.headers.location = redirect.location
}

const rewriteRedirects = (overlay) => {
  const rewrites = [
    rewriteSignInRedirect(overlay),
    rewriteNewPageRedirect(overlay)
  ]
  return (proxyRes, req) =>
    rewrites.forEach((rewrite) => rewrite(proxyRes, req))
}

const answerBadGateway = (overlay) => (error, req, res) => {
  console.warn(
    `Overlay ${overlay.id} could not be reached for ${req.path}`,
    error
  )
  if (!res.headersSent) {
    res
      .status(502)
      .type('text/plain')
      .send(`The real ${overlay.id} journey is not answering`)
  }
}

const proxyTo = (overlay) =>
  createProxyMiddleware({
    target: `http://127.0.0.1:${overlay.port}`,
    on: {
      proxyReq: fixRequestBody,
      proxyRes: rewriteRedirects(overlay),
      error: answerBadGateway(overlay)
    }
  })

const createPassThrough = (runningOverlays) => {
  const proxies = new Map()
  const proxyFor = (overlay) => {
    if (!proxies.has(overlay.id)) {
      proxies.set(overlay.id, proxyTo(overlay))
    }
    return proxies.get(overlay.id)
  }
  const passThrough = async (req, res, next) => {
    const route = routeRequest({
      path: req.path,
      overlays: runningOverlays(),
      currentOverlayId: req.session?.currentOverlayId,
      ownPages: ownPagesOf
    })
    if (!route) {
      next()
      return
    }
    if (route.via === 'first-overlay') {
      console.log(
        `Root path ${req.path} went to overlay ${route.overlay.id}, the first, as no overlay is current`
      )
    }
    await prepareProxiedRequestSession(req, route.overlay)
    if (route.via === 'taken-page' || route.via === 'new-page') {
      await serveOwnPage(req, res, route, route.overlay)
      return
    }
    proxyFor(route.overlay)(req, res, next)
  }
  return async (req, res, next) => {
    try {
      await passThrough(req, res, next)
    } catch (error) {
      next(error)
    }
  }
}

module.exports = { createPassThrough }
