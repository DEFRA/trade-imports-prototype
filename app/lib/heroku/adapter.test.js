const fs = require('fs')
const path = require('path')
import { describe, it, expect, afterEach } from 'vitest'
const { express } = require('../../../test-support/kit-dependencies')
const { trackTempDirs } = require('../../../test-support/content-folder')
const { createHerokuAdapter } = require('./adapter')

const { tempDir, removeAll } = trackTempDirs()
const servers = []

const record = { serviceName: 'Heroku service', serviceUrl: '/index' }

const viewsFolder = () => {
  const viewsDir = tempDir('views')
  const files = {
    'heroku/index.html': 'heroku index',
    'heroku/dashboard.html': 'heroku dashboard',
    'heroku/v1/dashboard.html': 'version one dashboard',
    'heroku/intro/index.html': 'heroku intro',
    'heroku/intro/start.html': 'heroku intro start',
    'error.html': 'root error page',
    'heroku/error.html': 'heroku error page'
  }
  for (const [file, text] of Object.entries(files)) {
    const target = path.join(viewsDir, file)
    fs.mkdirSync(path.dirname(target), { recursive: true })
    fs.writeFileSync(target, text)
  }
  return viewsDir
}

const startApp = async ({
  setUpHeroku,
  afterHeroku = () => {},
  record: appRecord = record
}) => {
  const viewsDir = viewsFolder()
  const adapter = createHerokuAdapter({ record: appRecord, viewsDir })
  setUpHeroku(adapter.requests)
  const app = express()
  app.engine('html', (file, options, done) =>
    fs.readFile(file, 'utf8', (error, text) =>
      done(error, `${text} [${options.serviceName ?? ''}]`)
    )
  )
  app.set('views', viewsDir)
  app.set('view engine', 'html')
  app.use(adapter.mount)
  afterHeroku(app)
  const server = await new Promise((resolve) => {
    const listening = app.listen(0, '127.0.0.1', () => resolve(listening))
  })
  servers.push(server)
  return {
    adapter,
    get: async (urlPath) => {
      const response = await fetch(
        `http://127.0.0.1:${server.address().port}${urlPath}`
      )
      return { status: response.status, text: await response.text() }
    }
  }
}

const afterHerokuRendering = (app) => {
  app.get('/later', (req, res) => res.render('error'))
  app.use((error, req, res, next) => {
    res.status(500).render('error')
  })
}

afterEach(async () => {
  await Promise.all(
    servers.splice(0).map((server) => new Promise((done) => server.close(done)))
  )
  removeAll()
})

describe('createHerokuAdapter', () => {
  it('answers a router under its base path, the root router before a version router', async () => {
    const { get } = await startApp({
      setUpHeroku: ({ setupRouter }) => {
        setupRouter().get('/shared', (req, res) => res.send('root'))
        setupRouter('/v1').get('/shared', (req, res) => res.send('version'))
        setupRouter('/v1').get('/only', (req, res) => res.send('version only'))
      },
      afterHeroku: () => {}
    })

    expect((await get('/shared')).text).toBe('root')
    expect((await get('/v1/shared')).text).toBe('version')
    expect((await get('/v1/only')).text).toBe('version only')
  })

  it('renders a bare view name from the Heroku folder', async () => {
    const { get } = await startApp({
      setUpHeroku: ({ setupRouter }) =>
        setupRouter().get('/page', (req, res) => res.render('dashboard')),
      afterHeroku: () => {}
    })

    expect((await get('/page')).text).toBe('heroku dashboard [Heroku service]')
  })

  it('renders the folder a version chooses inside the Heroku folder', async () => {
    const { get } = await startApp({
      setUpHeroku: ({ setupRouter }) => {
        const router = setupRouter('/v1')
        router.use((req, res, next) => {
          const render = res.render
          res.render = (view, ...rest) =>
            render.call(res, `v1/${view}`, ...rest)
          next()
        })
        router.get('/page', (req, res) => res.render('dashboard'))
      },
      afterHeroku: () => {}
    })

    expect((await get('/v1/page')).text).toBe(
      'version one dashboard [Heroku service]'
    )
  })

  it('hands res.render back as it was when no Heroku route answers', async () => {
    const { get } = await startApp({
      setUpHeroku: ({ setupRouter }) => setupRouter(),
      afterHeroku: afterHerokuRendering
    })

    expect((await get('/later')).text).toBe('root error page []')
  })

  it.each([
    [
      'throws',
      () => () => {
        throw new Error('broken handler')
      }
    ],
    ['passes an error on', () => (req, res, next) => next(new Error('broken'))]
  ])(
    'hands res.render back as it was when a Heroku handler %s',
    async (title, makeHandler) => {
      const { get } = await startApp({
        setUpHeroku: ({ setupRouter }) =>
          setupRouter().get('/fails', makeHandler()),
        afterHeroku: afterHerokuRendering
      })

      const response = await get('/fails')

      expect(response).toEqual({ status: 500, text: 'root error page []' })
    }
  )

  it('hands res.render back as it was when a handler leaves the router', async () => {
    const { get } = await startApp({
      setUpHeroku: ({ setupRouter }) =>
        setupRouter().get('/leaves', (req, res, next) => next('router')),
      afterHeroku: (app) =>
        app.get('/leaves', (req, res) => res.render('error'))
    })

    expect((await get('/leaves')).text).toBe('root error page []')
  })

  it('passes a path with a malformed escape on as not found', async () => {
    const { get } = await startApp({
      setUpHeroku: ({ setupRouter }) => setupRouter(),
      afterHeroku: () => {}
    })

    expect((await get('/%E0%A4%A')).status).toBe(404)
  })

  it('renders a view named by the path when no route answers, and passes on otherwise', async () => {
    const { get } = await startApp({
      setUpHeroku: ({ setupRouter }) => setupRouter(),
      afterHeroku: () => {}
    })

    expect((await get('/intro')).text).toBe('heroku intro [Heroku service]')
    expect((await get('/intro/start')).text).toBe(
      'heroku intro start [Heroku service]'
    )
    expect((await get('/no-such-view')).status).toBe(404)
  })

  it('renders Heroku index at /heroku', async () => {
    const { get } = await startApp({
      setUpHeroku: ({ setupRouter }) => setupRouter(),
      afterHeroku: () => {}
    })

    expect((await get('/heroku')).text).toBe('heroku index [Heroku service]')
  })

  it('gives root pages the record service name', async () => {
    const { get } = await startApp({
      setUpHeroku: ({ setupRouter }) =>
        setupRouter().get('/page', (req, res) => res.render('dashboard')),
      afterHeroku: () => {}
    })

    expect((await get('/page')).text).toContain('[Heroku service]')
  })

  it("records each router's base path, GET route paths and POST route paths in creation order", async () => {
    const { adapter } = await startApp({
      setUpHeroku: ({ setupRouter }) => {
        const root = setupRouter()
        root.get('/a', () => {})
        root.post('/b', () => {})
        const version = setupRouter('/v1')
        version.get('/c/:id', () => {})
        version.post('/c/:id', () => {})
      },
      afterHeroku: () => {}
    })

    expect(adapter.recordOfRouters()).toEqual([
      { basePath: '/', getPaths: ['/a'], postPaths: ['/b'] },
      { basePath: '/v1', getPaths: ['/c/:id'], postPaths: ['/c/:id'] }
    ])
  })

  it("gives the lift record's service name and URL as Heroku's locals", async () => {
    const { adapter } = await startApp({
      setUpHeroku: ({ setupRouter }) => setupRouter(),
      afterHeroku: () => {}
    })

    expect(adapter.herokuLocals()).toEqual({
      serviceName: 'Heroku service',
      serviceUrl: '/index'
    })
  })

  it('refuses a view whose version-owned copy was converted, and renders the same view under another version', async () => {
    const { get } = await startApp({
      record: {
        ...record,
        versions: [
          { basePath: '/v1', viewFolder: 'v1' },
          { basePath: '/v2', viewFolder: 'v2' }
        ],
        converted: ['app/views/heroku/v1/dashboard.html']
      },
      setUpHeroku: ({ setupRouter }) => {
        for (const base of ['/v1', '/v2']) {
          setupRouter(base).get('/page', (req, res) => res.render('dashboard'))
        }
      },
      afterHeroku: (app) =>
        app.use((error, req, res, next) => res.status(500).send(error.message))
    })

    expect(await get('/v1/page')).toEqual({
      status: 500,
      text: "Heroku's route for /v1/page rendered dashboard, a page converted under /v1"
    })
    expect(await get('/v2/page')).toEqual({
      status: 200,
      text: 'heroku dashboard [Heroku service]'
    })
  })
})
