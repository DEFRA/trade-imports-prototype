const govukPrototypeKit = require('govuk-prototype-kit')
const { requireFromKit } = require('../lib/kit-modules')
const realFrontends = require('../config/real-frontends.json')
const { runTimSnapshot } = require('../lib/snapshot-journeys/run-tim-snapshot')
const { canMarkHandoffs } = require('../lib/journey-engine')

const realJourneyIds = (frontends) =>
  Object.values(frontends.frontends).flatMap((frontend) =>
    Object.keys(frontend.sets)
  )

const createSnapshotToolsRouter = ({
  takeSnapshot = runTimSnapshot,
  isOffered = canMarkHandoffs,
  journeyIds = realJourneyIds(realFrontends)
} = {}) => {
  const router = govukPrototypeKit.requests.setupRouter()
  const readForm = requireFromKit('express').urlencoded({ extended: false })

  router.use('/tools/snapshot', (req, res, next) => {
    if (!isOffered()) {
      res.status(404).type('text/plain').send('Not available here')
      return
    }
    next()
  })

  router.get('/tools/snapshot', (req, res) => {
    res.render('tools/snapshot', { journeyIds })
  })

  router.post('/tools/snapshot', readForm, async (req, res) => {
    const journey = String(req.body.journey || '')
    const commit = String(req.body.commit || '').trim()
    if (!journeyIds.includes(journey)) {
      res.status(400).render('tools/snapshot', {
        journeyIds,
        refusal: `${journey || 'No journey'} is not a real journey a snapshot can be taken of.`
      })
      return
    }
    const outcome = await takeSnapshot({ journey, commit })
    res.render('tools/snapshot', {
      journeyIds,
      ...(outcome.ok ? { taken: outcome.result } : { refusal: outcome.message })
    })
  })

  return router
}

module.exports = createSnapshotToolsRouter()
module.exports.createSnapshotToolsRouter = createSnapshotToolsRouter
