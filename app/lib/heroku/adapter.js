const fs = require('fs')
const path = require('path')
const { requireFromKit } = require('../kit-modules')

const VIEW_FOLDER = 'heroku'
const INDEX_PATH = '/heroku'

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

const getPathsOfRouter = (router) =>
  router.stack
    .filter((layer) => layer.route?.methods.get)
    .map((layer) => layer.route.path)

const enterHeroku = (res, { serviceName, serviceUrl }) => {
  const { render } = res
  const outsideLocals = { ...res.locals }
  res.render = (view, ...rest) =>
    render.call(res, `${VIEW_FOLDER}/${view}`, ...rest)
  Object.assign(res.locals, { serviceName, serviceUrl })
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
    const putBack = enterHeroku(res, record)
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
      getPaths: getPathsOfRouter(router)
    }))

  return { requests: { setupRouter }, mount, recordOfRouters }
}

module.exports = {
  createHerokuAdapter,
  getPathsOfRouter,
  INDEX_PATH,
  VIEW_FOLDER
}
