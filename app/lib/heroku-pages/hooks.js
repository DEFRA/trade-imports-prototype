const { lookupPostcode } = require('../postcode-lookup/lookup-postcode')
const { readCannedYaml } = require('../converted-heroku/read-canned-yaml')

const postcodeLookup = {
  async get(ctx, model) {
    const { postcode } = ctx.req.query
    if (postcode === undefined) {
      return
    }
    const lookup = await lookupPostcode(postcode)
    const errorWords = {
      missing: model.content.text.missingError,
      invalid: model.content.text.invalidError
    }
    Object.assign(model, {
      postcodeInput: String(postcode),
      error: errorWords[lookup.status],
      lookup
    })
  }
}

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

module.exports = { index, 'postcode-lookup': postcodeLookup }
