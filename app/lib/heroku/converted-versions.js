const heroku = require('./index')
const { loadJourney } = require('../journey-engine/loader')
const { pageForRequest } = require('../journey-engine/router')
const record = require('../../../heroku.json')

const registered = new Map()

const trimmed = (urlPath) => urlPath.replace(/\/+$/, '') || '/'

const parametersOf = (pattern, urlPath) => {
  const wanted = trimmed(pattern).split('/')
  const got = trimmed(urlPath).split('/')
  if (wanted.length !== got.length) {
    return null
  }
  const parameters = {}
  for (let index = 0; index < wanted.length; index += 1) {
    if (wanted[index].startsWith(':')) {
      parameters[wanted[index].slice(1)] = decodeURIComponent(got[index])
    } else if (wanted[index] !== got[index]) {
      return null
    }
  }
  return parameters
}

const queryOf = (url) => (url.includes('?') ? url.slice(url.indexOf('?')) : '')

const modelFromHeroku = (model) => {
  const { journey, page, content, data, ...herokuModel } = model
  return herokuModel
}

/**
 * Helpers for a content journey that converts the pages of a lifted Heroku
 * version.
 *
 * @param {object} options
 * @param {string} options.journeyId the content journey's id
 * @param {string} options.basePath the lifted version's base path
 * @param {string} [options.contentDir] the folder the journey is read from,
 *   when it is not content/
 * @param {{ path: string, page: string, methods?: string[] }[]} [options.table]
 *   Heroku paths a page answers that are not its flat page path. `methods`
 *   defaults to GET. A path parameter's value reaches the page as a query
 *   value.
 * @returns {{ withHooks: Function, viaHeroku: Function, answers: Function }}
 *   `withHooks(hooks)` returns the journey's hooks with one `routes` hook that
 *   runs the version's middleware before the `routes` hook given in `hooks`.
 *   `viaHeroku()` returns the page hooks of a page whose rules are Heroku's.
 *   `answers({ method, relativePath })` says whether the journey answers a
 *   request.
 */
const convertVersion = ({ journeyId, basePath, table = [], contentDir }) => {
  const version = record.versions.find((entry) => entry.basePath === basePath)
  const versionMiddleware = require(`./lifted/${version.file}`).middleware

  const entryAnswering = (method, relativePath) =>
    table
      .filter(({ methods = ['GET'] }) => methods.includes(method))
      .map((entry) => ({
        entry,
        parameters: parametersOf(entry.path, relativePath)
      }))
      .find(({ parameters }) => parameters)

  let journeyHooks = {}

  const hookRoutePaths = () => {
    const stubRouter = { get() {}, post() {}, use() {} }
    const stubJourney = { basePath, routes: {} }
    return [journeyHooks, ...Object.values(journeyHooks)]
      .filter((hook) => typeof hook?.routes === 'function')
      .flatMap((hook) =>
        Object.values(hook.routes(stubRouter, stubJourney) || {})
      )
  }

  const hookRouteAnswering = (relativePath) =>
    hookRoutePaths().some(
      (route) =>
        route.startsWith(basePath) &&
        parametersOf(route.slice(basePath.length) || '/', relativePath)
    )

  const answers = ({ method, relativePath }) =>
    Boolean(entryAnswering(method, relativePath)) ||
    Boolean(
      pageForRequest(loadJourney(journeyId, { contentDir }), basePath, {
        path: relativePath
      })
    ) ||
    hookRouteAnswering(relativePath)

  const rewriteToPage = (req, { entry, parameters }) => {
    const journey = loadJourney(journeyId, { contentDir })
    if (!journey.byId.has(entry.page)) {
      console.warn(
        'Journey %s has no page %s for Heroku path %s',
        journeyId,
        entry.page,
        req.path
      )
      return false
    }
    req.herokuUrl = req.url
    Object.defineProperty(req, 'query', {
      value: { ...req.query, ...parameters },
      configurable: true,
      writable: true
    })
    const expressAddedSlash =
      req.path === '/' && !req.originalUrl.split('?')[0].endsWith('/')
    const slash = expressAddedSlash ? '//' : '/'
    req.url = `${slash}${entry.page}${queryOf(req.url)}`
    return true
  }

  const enterVersion = (req, res, next) => {
    const method = req.method === 'HEAD' ? 'GET' : req.method
    const match = entryAnswering(method, req.path)
    const answered = match
      ? rewriteToPage(req, match)
      : answers({ method, relativePath: req.path })
    if (!answered) {
      next()
      return
    }
    heroku.delegateRenderAndRedirectToCapture(res)
    versionMiddleware(req, res, () => {
      Object.assign(res.locals, heroku.herokuLocals())
      next()
    })
  }

  const withHooks = (hooks) => {
    journeyHooks = hooks
    return {
      ...hooks,
      routes(router, initial) {
        router.use(basePath, enterVersion)
        return hooks.routes ? hooks.routes(router, initial) : {}
      }
    }
  }

  const runHeroku = (ctx) => {
    const { req } = ctx
    return heroku.runRootRoutes(
      req,
      ctx.res,
      req.herokuUrl || req.originalUrl.slice(basePath.length) || '/'
    )
  }

  const viaHeroku = () => ({
    getOnError: true,
    async validate(ctx) {
      ctx.herokuOutcome = await runHeroku(ctx)
      return { ok: ctx.herokuOutcome.kind !== 'render' }
    },
    async get(ctx, model) {
      const outcome = ctx.herokuOutcome ?? (await runHeroku(ctx))
      if (outcome.kind === 'redirect' && !ctx.preview) {
        return { redirect: outcome.url }
      }
      if (outcome.kind === 'render') {
        Object.assign(model, modelFromHeroku(outcome.model))
      }
      if (outcome.kind === 'none') {
        console.warn(
          'Heroku answered no route for page %s of journey %s at %s',
          ctx.page.id,
          journeyId,
          ctx.req.originalUrl
        )
      }
      return undefined
    },
    process(ctx) {
      const outcome = ctx.herokuOutcome
      return outcome?.kind === 'redirect'
        ? { redirect: outcome.url }
        : undefined
    }
  })

  const converted = {
    withHooks,
    viaHeroku,
    answers
  }
  registered.set(journeyId, converted)
  return converted
}

const convertedVersionOf = (journeyId) => registered.get(journeyId)

module.exports = { convertVersion, convertedVersionOf }
