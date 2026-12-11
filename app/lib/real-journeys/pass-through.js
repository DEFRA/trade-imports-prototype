const {
  createProxyMiddleware,
  fixRequestBody
} = require('http-proxy-middleware')
const { routeRequest } = require('./request-router')
const { redirectAfterSignIn } = require('./sign-in-redirect')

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
      proxyRes: rewriteSignInRedirect(overlay),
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
  return async (req, res, next) => {
    const route = routeRequest({
      path: req.path,
      overlays: runningOverlays(),
      currentOverlayId: req.session?.currentOverlayId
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
    proxyFor(route.overlay)(req, res, next)
  }
}

module.exports = { createPassThrough }
