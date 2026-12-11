const { createRequire } = require('module')

const kitRequire = createRequire(
  require.resolve('govuk-prototype-kit/package.json')
)

module.exports = {
  express: kitRequire('express'),
  expressSession: kitRequire('express-session'),
  autoStoreData: kitRequire('./lib/session').autoStoreData
}
