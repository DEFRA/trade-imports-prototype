const { readCannedYaml } = require('../converted-heroku/read-canned-yaml')
const { postcodeLookupPage } = require('../converted-heroku/postcode-lookup')

const index = {
  get(ctx, model) {
    Object.assign(
      model,
      readCannedYaml({
        journeyId: 'heroku-pages',
        pageId: 'index',
        fileName: 'versions.yaml'
      })
    )
  }
}

module.exports = { index, 'postcode-lookup': postcodeLookupPage }
