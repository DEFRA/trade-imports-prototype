const { lookupPostcode } = require('../postcode-lookup/lookup-postcode')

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

module.exports = { 'postcode-lookup': postcodeLookup }
