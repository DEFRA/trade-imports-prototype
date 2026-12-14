const path = require('path')
const { getPathsOfRouter } = require('../../app/lib/heroku/adapter')

const { isUnder } = require('./source-map')

const PROTOTYPE_ROUTE_FILES = ['index', 'tools', 'research', 'vendor']

const clashesOf = ({ herokuPaths, prototypePaths, setBases, contentBases }) =>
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
    ...contentBases
      .filter((base) => isUnder(herokuPath, base))
      .map((base) => ({
        path: herokuPath,
        answeredBy: `the content journey at ${base}`,
        winner: 'Heroku'
      }))
  ])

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
  const rootRouter = heroku
    .recordOfRouters()
    .find((router) => router.basePath === '/')
  const setIds = Object.values(readRegistry().frontends).flatMap((frontend) =>
    Object.keys(frontend.sets)
  )
  return clashesOf({
    herokuPaths: rootRouter.getPaths,
    prototypePaths: PROTOTYPE_ROUTE_FILES.flatMap((file) =>
      getPathsOfRouter(require(path.join(appDir, 'routes', `${file}.js`)))
    ),
    setBases: setIds.map(setBaseOf),
    contentBases: getJourneys()
      .filter((journey) => journey.source === 'content' && !journey.error)
      .map((journey) => journey.basePath)
  })
}

module.exports = { clashesOf, currentClashes }
