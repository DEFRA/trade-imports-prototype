const path = require('path')
const { createHerokuAdapter } = require('./adapter')
const record = require('../../../heroku.json')

module.exports = createHerokuAdapter({
  record,
  viewsDir: path.join(__dirname, '..', '..', 'views')
})
