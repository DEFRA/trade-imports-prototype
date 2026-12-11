const govukPrototypeKit = require('govuk-prototype-kit')
const router = govukPrototypeKit.requests.setupRouter()

const LAYOUT_LIBRARY_PATH = '/vendor/elk.bundled.js'

router.get(LAYOUT_LIBRARY_PATH, (req, res) => {
  res.sendFile(require.resolve('elkjs/lib/elk.bundled.js'))
})

module.exports = router
module.exports.LAYOUT_LIBRARY_PATH = LAYOUT_LIBRARY_PATH
