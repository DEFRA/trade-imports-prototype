const fs = require('fs')
const path = require('path')
const { getPathsOfRouter } = require('../../app/lib/heroku/adapter')

const { isUnder } = require('./source-map')

const PROTOTYPE_ROUTE_FILES = ['index', 'tools', 'research', 'vendor']

const clashesOf = ({ herokuPaths, prototypePaths, setBases, contentPaths }) =>
  herokuPaths.flatMap((herokuPath) => [
    ...(prototypePaths.includes(herokuPath)
      ? [
          {
            path: herokuPath,
            answeredBy: 'a prototype page',
            winner: 'the prototype'
          }
        ]
      : []),
    ...setBases
      .filter((base) => isUnder(herokuPath, base))
      .map((base) => ({
        path: herokuPath,
        answeredBy: `the real journey at ${base}`,
        winner: 'the real journey while it runs, otherwise Heroku'
      })),
    ...contentPaths
      .filter((entry) => entry.path === herokuPath)
      .map(({ base, answered }) => ({
        path: herokuPath,
        answeredBy: `the content journey at ${base}`,
        winner: answered ? 'the content journey' : 'Heroku'
      }))
  ])

const joinedPath = (base, relativePath) =>
  relativePath === '/' ? base : `${base}${relativePath}`

const loadHooksOf = (appDir, journeyId) => {
  const file = path.join(appDir, 'lib', journeyId, 'hooks.js')
  if (fs.existsSync(file)) {
    require(file)
  }
}

const contentPathsOf = ({ appDir, journey, routers }) => {
  const { loadJourney } = require(
    path.join(appDir, 'lib', 'journey-engine', 'loader')
  )
  const { pageForRequest } = require(
    path.join(appDir, 'lib', 'journey-engine', 'router')
  )
  const { convertedVersionOf } = require(
    path.join(appDir, 'lib', 'heroku', 'converted-versions')
  )
  loadHooksOf(appDir, journey.id)
  const converted = convertedVersionOf(journey.id)
  const loaded = loadJourney(journey.id)
  const answeredBy = (method, relativePath) =>
    converted
      ? converted.answers({ method, relativePath })
      : Boolean(
          pageForRequest(loaded, journey.basePath, { path: relativePath })
        )

  const rootPaths = routers
    .filter((router) => router.basePath === '/')
    .flatMap((router) => router.getPaths)
    .filter((herokuPath) => isUnder(herokuPath, journey.basePath))
    .map((herokuPath) => ({
      path: herokuPath,
      base: journey.basePath,
      answered: answeredBy('GET', herokuPath.slice(journey.basePath.length))
    }))
  const versionPaths = routers
    .filter((router) => router.basePath === journey.basePath)
    .flatMap((router) => [
      ...router.getPaths.map((relativePath) => ({
        relativePath,
        method: 'GET'
      })),
      ...router.postPaths.map((relativePath) => ({
        relativePath,
        method: 'POST'
      }))
    ])
    .map(({ relativePath, method }) => ({
      path: joinedPath(journey.basePath, relativePath),
      base: journey.basePath,
      answered: answeredBy(method, relativePath)
    }))
  return [...rootPaths, ...versionPaths].reduce(
    (merged, entry) =>
      merged.some((seen) => seen.path === entry.path)
        ? merged.map((seen) =>
            seen.path === entry.path
              ? { ...seen, answered: seen.answered || entry.answered }
              : seen
          )
        : [...merged, entry],
    []
  )
}

const currentClashes = ({ repoRoot }) => {
  const appDir = path.join(repoRoot, 'app')
  const heroku = require(path.join(appDir, 'lib', 'heroku'))
  require(path.join(appDir, 'routes', 'heroku.js'))
  const { getJourneys } = require(
    path.join(appDir, 'config', 'shared', 'journeys')
  )
  const { readRegistry } = require(
    path.join(appDir, 'lib', 'real-journeys', 'registry')
  )
  const { setBaseOf } = require(
    path.join(appDir, 'lib', 'real-journeys', 'set-base')
  )
  const routers = heroku.recordOfRouters()
  const rootRouter = routers.find((router) => router.basePath === '/')
  const setIds = Object.values(readRegistry().frontends).flatMap((frontend) =>
    Object.keys(frontend.sets)
  )
  return clashesOf({
    herokuPaths: [
      ...rootRouter.getPaths,
      ...routers
        .filter((router) => router.basePath !== '/')
        .flatMap((router) =>
          [...router.getPaths, ...router.postPaths].map((relativePath) =>
            joinedPath(router.basePath, relativePath)
          )
        )
    ].filter((herokuPath, index, all) => all.indexOf(herokuPath) === index),
    prototypePaths: PROTOTYPE_ROUTE_FILES.flatMap((file) =>
      getPathsOfRouter(require(path.join(appDir, 'routes', `${file}.js`)))
    ),
    setBases: setIds.map(setBaseOf),
    contentPaths: getJourneys()
      .filter((journey) => journey.source === 'content' && !journey.error)
      .flatMap((journey) => contentPathsOf({ appDir, journey, routers }))
  })
}

module.exports = { clashesOf, currentClashes }
