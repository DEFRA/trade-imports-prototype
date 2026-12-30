const govukPrototypeKit = require('govuk-prototype-kit')
const router = govukPrototypeKit.requests.setupRouter()

const LAYOUT_LIBRARY_PATH = '/vendor/elk.bundled.js'

const VENDORED_FILES = {
  [LAYOUT_LIBRARY_PATH]: 'elkjs/lib/elk.bundled.js',
  '/vendor/accessible-autocomplete.min.js':
    'accessible-autocomplete/dist/accessible-autocomplete.min.js',
  '/vendor/accessible-autocomplete.min.css':
    'accessible-autocomplete/dist/accessible-autocomplete.min.css'
}

Object.entries(VENDORED_FILES).forEach(([urlPath, packageFile]) => {
  router.get(urlPath, (req, res) => {
    res.sendFile(require.resolve(packageFile))
  })
})

module.exports = router
module.exports.LAYOUT_LIBRARY_PATH = LAYOUT_LIBRARY_PATH
