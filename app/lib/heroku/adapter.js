const fs = require('fs')
const path = require('path')
const { requireFromKit } = require('../kit-modules')

const VIEW_FOLDER = 'heroku'
const INDEX_PATH = '/heroku'
const VERSION_VIEWS_ROOT = 'app/views/heroku'

const express = requireFromKit('express')

const decodedPathOf = (urlPath) => {
  try {
    return decodeURI(urlPath)
  } catch (err) {
    if (err instanceof URIError) {
      return null
    }
    throw err
  }
}

const viewNamedBy = (viewsDir, urlPath) => {
  const decoded = decodedPathOf(urlPath)
  if (decoded === null) {
    return null
  }
  const name = decoded.normalize().replace(/^\/|\/$/g, '')
  if (!name) {
    return null
  }
  const folder = path.join(viewsDir, VIEW_FOLDER)
  const exists = (candidate) => {
    const file = path.resolve(folder, candidate)
    return !path.relative(folder, file).startsWith('..') && fs.existsSync(file)
  }
  return [`${name}.html`, path.join(name, 'index.html')].some(exists)
    ? name
    : null
}

const getPathsOfRouter = (router, method = 'get') =>
  router.stack
    .filter((layer) => layer.route?.methods[method])
    .map((layer) => layer.route.path)

const herokuLocalsOf = ({ serviceName, serviceUrl }) => ({
  serviceName,
  serviceUrl
})

const convertedVersionOwning = (record, req, view) => {
  const urlPath = req.originalUrl.split('?')[0]
  const version = (record.versions ?? []).find(
    ({ basePath }) => urlPath === basePath || urlPath.startsWith(`${basePath}/`)
  )
  const owned = version
    ? `${VERSION_VIEWS_ROOT}/${version.viewFolder}/${view}.html`
    : null
  return owned && (record.converted ?? []).includes(owned) ? version : null
}

const enterHeroku = (req, res, record) => {
  const { render } = res
  const outsideLocals = { ...res.locals }
  res.render = (view, ...rest) => {
    const version = convertedVersionOwning(record, req, view)
    if (version) {
      console.warn(
        'Heroku rendered view %s, a converted page of %s, for %s',
        view,
        version.basePath,
        req.originalUrl
      )
      throw new Error(
        `Heroku's route for ${req.originalUrl} rendered ${view}, a page converted under ${version.basePath}`
      )
    }
    return render.call(res, `${VIEW_FOLDER}/${view}`, ...rest)
  }
  Object.assign(res.locals, herokuLocalsOf(record))
  return () => {
    res.render = render
    res.locals = outsideLocals
  }
}

const renderNamedView = (name, res, next) =>
  res.render(name, {}, (error, html) => {
    if (error) {
      next(error)
      return
    }
    res.set({ 'Content-type': 'text/html; charset=utf-8' })
    res.end(html)
  })

const outcomeCaptures = new WeakMap()

const delegateRenderAndRedirectToCapture = (res) => {
  const { render, redirect } = res
  res.render = (...args) =>
    outcomeCaptures.has(res)
      ? outcomeCaptures.get(res).render(...args)
      : render.apply(res, args)
  res.redirect = (...args) =>
    outcomeCaptures.has(res)
      ? outcomeCaptures.get(res).redirect(...args)
      : redirect.apply(res, args)
}

const createHerokuAdapter = ({ record, viewsDir }) => {
  const inner = express.Router()
  const routers = []

  const setupRouter = (basePath = '/') => {
    const router = express.Router()
    inner.use(basePath, router)
    routers.push({ basePath, router })
    return router
  }

  const viewAnswering = (req) => {
    if (req.method !== 'GET') {
      return null
    }
    return req.path === INDEX_PATH ? 'index' : viewNamedBy(viewsDir, req.path)
  }

  const mount = (req, res, next) => {
    const putBack = enterHeroku(req, res, record)
    inner(req, res, (error) => {
      const view = error ? null : viewAnswering(req)
      if (!view) {
        putBack()
        next(error)
        return
      }
      renderNamedView(view, res, (renderError) => {
        putBack()
        next(renderError)
      })
    })
  }

  const recordOfRouters = () =>
    routers.map(({ basePath, router }) => ({
      basePath,
      getPaths: getPathsOfRouter(router),
      postPaths: getPathsOfRouter(router, 'post')
    }))

  const rootRouter = () =>
    routers.find(({ basePath }) => basePath === '/').router

  const runRootRoutes = (req, res, url) =>
    new Promise((resolve, reject) => {
      const urlBefore = req.url
      const finish = (settle, outcome) => {
        outcomeCaptures.delete(res)
        req.url = urlBefore
        settle(outcome)
      }
      outcomeCaptures.set(res, {
        render: (view, model = {}) =>
          finish(resolve, { kind: 'render', view, model }),
        redirect: (...args) =>
          finish(resolve, { kind: 'redirect', url: args.at(-1) })
      })
      req.url = url
      rootRouter()(req, res, (error) =>
        error ? finish(reject, error) : finish(resolve, { kind: 'none' })
      )
    })

  return {
    requests: { setupRouter },
    mount,
    recordOfRouters,
    herokuLocals: () => herokuLocalsOf(record),
    delegateRenderAndRedirectToCapture,
    runRootRoutes
  }
}

module.exports = {
  createHerokuAdapter,
  getPathsOfRouter,
  INDEX_PATH,
  VIEW_FOLDER
}
