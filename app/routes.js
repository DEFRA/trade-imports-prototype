const { useAtomicFileStore } = require('./lib/session-store')

useAtomicFileStore()

const fs = require('fs')
const path = require('path')
const govukPrototypeKit = require('govuk-prototype-kit')
const router = govukPrototypeKit.requests.setupRouter()
const { JOURNEYS, setMountedIds } = require('./config/shared/journeys')
const { createJourneyRouter, watchContent } = require('./lib/journey-engine')
const {
  saveSessionBeforeRedirectAndRender
} = require('./lib/save-session-before-sending')

const indexRoutes = require('./routes/index.js')
const toolsRoutes = require('./routes/tools.js')
const handoffsRoutes = require('./routes/handoffs.js')
const researchRoutes = require('./routes/research.js')
const vendorRoutes = require('./routes/vendor.js')
const walkthroughsRoutes = require('./routes/walkthroughs.js')
const snapshotToolsRoutes = require('./routes/snapshot-tools.js')
const conversionCheckRoutes = require('./routes/conversion-check.js')

router.use(saveSessionBeforeRedirectAndRender)

router.use((req, res, next) => {
  res.locals.currentPath = req.path
  const query = new URLSearchParams(req.originalUrl.split('?')[1] || '')
  query.delete('participant')
  const rest = query.toString()
  res.locals.currentUrl = req.path + (rest ? `?${rest}` : '')
  res.locals.participantHref = `${req.path}?${rest ? `${rest}&` : ''}participant`
  next()
})

router.use('/', researchRoutes)
router.use('/', indexRoutes)
router.use('/', toolsRoutes)
router.use('/', vendorRoutes)
router.use('/', walkthroughsRoutes)
router.use('/', snapshotToolsRoutes)
router.use('/', conversionCheckRoutes)

const mounted = []

function hooksFor(id) {
  const file = path.join(__dirname, 'lib', id, 'hooks.js')
  return fs.existsSync(file) ? require(file) : {}
}

JOURNEYS.filter(
  (journey) => journey.source === 'content' && !journey.error
).forEach((journey) => {
  try {
    createJourneyRouter(router, journey.id, hooksFor(journey.id))
    mounted.push(journey.id)
    console.log(
      `✓ Loaded content journey: ${journey.name} (${journey.basePath})`
    )
  } catch (error) {
    console.warn(
      `⚠ Warning: Could not mount content journey ${journey.id} (${journey.basePath})`,
      error
    )
  }
})

JOURNEYS.filter(
  (journey) => journey.source === 'legacy' && journey.mount
).forEach((journey) => {
  try {
    const routeModule = require(`./routes/${journey.id}.js`)
    router.use('/', routeModule)
    mounted.push(journey.id)
    console.log(`✓ Loaded journey: ${journey.name} (${journey.basePath})`)
  } catch (error) {
    console.warn(
      `⚠ Warning: Could not load route file for journey ${journey.name} (${journey.basePath})`,
      error
    )
  }
})

router.use('/', handoffsRoutes)

setMountedIds(mounted)

watchContent()

module.exports = router
