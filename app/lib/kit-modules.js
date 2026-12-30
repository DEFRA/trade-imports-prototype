const { createRequire } = require('module')

const requireFromKit = createRequire(
  require.resolve('govuk-prototype-kit/package.json')
)

module.exports = { requireFromKit }
