const fs = require('fs')
const path = require('path')
require('../../../app/routes/heroku.js')
const heroku = require('../../../app/lib/heroku')
const dashboardTemplates = require('../../../app/lib/heroku/lifted/data/dashboard-templates')
const addressBook = require('../../../app/lib/heroku/lifted/data/address-book')
const transporters = require('../../../app/lib/heroku/lifted/data/transporters')
const {
  buildDashboardNotificationSnapshot
} = require('../../../app/lib/heroku/lifted/data/dashboard-notification-snapshots')
const {
  JOURNEY_PATH_PREFIXES
} = require('../../../app/lib/heroku/lifted/version-mount')

const journeySegmentNamed = (name) =>
  JOURNEY_PATH_PREFIXES.find((prefix) => prefix === `/${name}`).slice(1)

const PARAMETER_VALUES = {
  templateId: () => dashboardTemplates[0].id,
  addressId: () => addressBook.addresses[0].id,
  transporterId: () => transporters[0].id,
  documentId: () =>
    buildDashboardNotificationSnapshot().uploadedDocuments[0].documentReference,
  type: () => journeySegmentNamed('live-animals'),
  section: () => journeySegmentNamed('origin-of-the-import')
}

const isMiddlewarePath = (routePath) =>
  routePath.includes('*') || routePath.includes('{')

const fillParameters = (routePath, mountedAs) =>
  routePath.replace(/:(\w+)/g, (parameter, name) => {
    if (!PARAMETER_VALUES[name]) {
      throw new Error(
        `Heroku route ${routePath} in ${mountedAs} has a parameter ${name} with no example value`
      )
    }
    return PARAMETER_VALUES[name]()
  })

const joinPaths = (basePath, routePath) =>
  basePath === '/'
    ? routePath
    : `${basePath}${routePath === '/' ? '' : routePath}`

const herokuRouters = () =>
  heroku.recordOfRouters().map(({ basePath, getPaths, postPaths }) => ({
    basePath,
    urls: getPaths
      .filter((routePath) => !isMiddlewarePath(routePath))
      .map((routePath) =>
        joinPaths(basePath, fillParameters(routePath, basePath))
      ),
    postUrls: postPaths
      .filter((routePath) => !isMiddlewarePath(routePath))
      .map((routePath) =>
        joinPaths(basePath, fillParameters(routePath, basePath))
      )
  }))

const exampleParameter = (name) => PARAMETER_VALUES[name]()

const SYNCED_ANIMALS_FOLDER = path.join(
  __dirname,
  '..',
  '..',
  '..',
  'app',
  'data',
  'animals'
)

const readSyncedAnimals = (file) =>
  JSON.parse(fs.readFileSync(path.join(SYNCED_ANIMALS_FOLDER, file), 'utf8'))

const syncedAnimals = {
  addressBook: () => readSyncedAnimals('address-book.json'),
  transporters: () => readSyncedAnimals('transporters.json'),
  originCountryNames: () =>
    readSyncedAnimals('origin-country-labels.json').map(({ name }) => name),
  commodityGroup: (code) =>
    readSyncedAnimals('live-animals/commodity-groups.json').find(
      (group) => group.code === code
    )
}

const latestHerokuBasePath = () => {
  const record = JSON.parse(
    fs.readFileSync(
      path.join(__dirname, '..', '..', '..', 'heroku.json'),
      'utf8'
    )
  )
  return record.versions.find((version) => version.viewFolder === record.latest)
    .basePath
}

module.exports = {
  herokuRouters,
  exampleParameter,
  syncedAnimals,
  latestHerokuBasePath
}
