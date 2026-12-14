const { express, expressSession, autoStoreData } = require('./kit-dependencies')
const { createPassThrough } = require('../app/lib/real-journeys/pass-through')

/**
 * An Express app wired as the Kit wires its session: parsers, a memory
 * session store and the Kit's `autoStoreData`, with the pass-through
 * mounted for `overlays`, or `mount(app)` called in its place. `/kit/data`
 * answers what the session holds. Returns its origin and a function that
 * closes it.
 */
const startKitLikeApp = async (overlays, { mount } = {}) => {
  const app = express()
  app.use(
    expressSession({ secret: 'test', resave: false, saveUninitialized: true })
  )
  app.use(express.json())
  app.use(express.urlencoded({ extended: true }))
  app.use(autoStoreData)
  app.get('/kit/data', (req, res) =>
    res.json({
      data: req.session.data,
      currentOverlayId: req.session.currentOverlayId,
      overlayAnswers: req.session.overlayAnswers
    })
  )
  if (mount) {
    mount(app)
  } else {
    app.use(createPassThrough(() => overlays))
  }
  const server = await new Promise((resolve) => {
    const listening = app.listen(0, '127.0.0.1', () => resolve(listening))
  })
  return {
    origin: `http://127.0.0.1:${server.address().port}`,
    close: () => new Promise((done) => server.close(done))
  }
}

/**
 * A browser's view of `origin`: it keeps the session cookie between calls
 * and never follows a redirect.
 */
const browserAt = (origin) => {
  const jar = new Map()
  const call = async (path, init = {}) => {
    const cookie = [...jar]
      .map(([name, value]) => `${name}=${value}`)
      .join('; ')
    const response = await fetch(`${origin}${path}`, {
      redirect: 'manual',
      ...init,
      headers: { ...init.headers, cookie }
    })
    for (const raw of response.headers.getSetCookie()) {
      const [pair] = raw.split(';')
      jar.set(
        pair.slice(0, pair.indexOf('=')),
        pair.slice(pair.indexOf('=') + 1)
      )
    }
    return response
  }
  return {
    get: call,
    post: (path, body, contentType) =>
      call(path, {
        method: 'POST',
        body,
        headers: { 'content-type': contentType }
      })
  }
}

module.exports = { startKitLikeApp, browserAt }
