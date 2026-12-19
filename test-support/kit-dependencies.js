const { requireFromKit } = require('../app/lib/kit-modules')

module.exports = {
  express: requireFromKit('express'),
  expressSession: requireFromKit('express-session'),
  autoStoreData: requireFromKit('./lib/session').autoStoreData
}
