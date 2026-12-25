const fs = require('fs')
const path = require('path')
const govukPrototypeKit = require('govuk-prototype-kit')
const { requireFromKit } = require('../lib/kit-modules')
const { SITE_DIR } = require('../lib/walkthroughs/site')

const createWalkthroughsRouter = (siteDir) => {
  const router = govukPrototypeKit.requests.setupRouter()
  const serveSite = requireFromKit('express').static(siteDir)

  let warnedNoSite = false

  router.use('/walkthroughs', (req, res, next) => {
    if (fs.existsSync(path.join(siteDir, 'index.html'))) {
      return serveSite(req, res, next)
    }
    if (!warnedNoSite) {
      warnedNoSite = true
      console.warn(
        `No walkthroughs site in ${siteDir} to serve at ${req.originalUrl}: showing the page that says there are none`
      )
    }
    return res.render('walkthroughs/none')
  })

  return router
}

module.exports = createWalkthroughsRouter(SITE_DIR)
module.exports.createWalkthroughsRouter = createWalkthroughsRouter
