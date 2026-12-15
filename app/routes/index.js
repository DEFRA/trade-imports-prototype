// From DEFRA/content-driven-prototype (MIT/OGL, see LICENSES/)
const govukPrototypeKit = require('govuk-prototype-kit')
const router = govukPrototypeKit.requests.setupRouter()
const { homepageSections } = require('../config/shared/journeys')
const { canMarkHandoffs } = require('../lib/journey-engine')

/**
 * Homepage route
 * Builds the sections from the journey registry on every request, so edits to
 * app/config/shared/journeys.yaml or a content journey's `homepage:` block
 * show up on refresh without a restart.
 */
router.get('/', function (req, res) {
  res.render('index', {
    sections: homepageSections(),
    canTakeSnapshots: canMarkHandoffs()
  })
})

module.exports = router
