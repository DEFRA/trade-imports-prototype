const { prepareHerokuPostcodeData } = require('../app/lib/heroku/postcode-data')
const record = require('../heroku.json')

prepareHerokuPostcodeData({ record }).catch((error) => {
  console.error('Heroku postcode data could not be prepared', error)
  process.exit(1)
})
