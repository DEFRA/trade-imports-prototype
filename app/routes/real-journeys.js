const fs = require('fs')
const govukPrototypeKit = require('govuk-prototype-kit')
const router = govukPrototypeKit.requests.setupRouter()
const { LAYOUT_LIBRARY_PATH } = require('./vendor')
const {
  buildFlowGraph,
  takeRequestFor
} = require('../lib/real-journeys/inventory')
const { runningOverlays } = require('../lib/real-journeys/runtime-record')
const { seedExamples } = require('../lib/real-journeys/seeding')

const overlayNamed = (req) =>
  runningOverlays().find((overlay) => overlay.id === req.params.overlay)

const loadInventory = (overlay) => {
  try {
    return { rows: JSON.parse(fs.readFileSync(overlay.inventoryFile, 'utf8')) }
  } catch (error) {
    console.warn(
      `Overlay ${overlay.id}: could not read its inventory ${overlay.inventoryFile}`,
      error
    )
    return { missing: error.code === 'ENOENT' }
  }
}

const pageViewsOf = (overlay, rows) =>
  rows.map((row) => ({
    ...row,
    takeRequest: takeRequestFor(
      { overlayId: overlay.id, pin: overlay.pin },
      row
    )
  }))

const diagramGraphsOf = (rows) => ({
  main: buildFlowGraph(rows),
  groups: []
})

const answerNotFound = (res) =>
  res.status(404).type('text/plain').send('No such real journey')

const answerFailure = (res, message) =>
  res.status(502).type('text/plain').send(message)

const answerWithInventory = (res, inventory, answerRows) => {
  if (inventory.rows) {
    answerRows(inventory.rows)
  } else if (inventory.missing) {
    answerNotFound(res)
  } else {
    answerFailure(res, 'The real journey inventory could not be read')
  }
}

router.get('/tools/real-journeys/:overlay', (req, res) => {
  const overlay = overlayNamed(req)
  if (!overlay) {
    answerNotFound(res)
    return
  }
  answerWithInventory(res, loadInventory(overlay), (rows) =>
    res.render('tools/real-journey', {
      overlay,
      pages: pageViewsOf(overlay, rows),
      layoutLibraryPath: LAYOUT_LIBRARY_PATH,
      graphJson: JSON.stringify(diagramGraphsOf(rows)).replace(/</g, '\\u003c')
    })
  )
})

router.get('/tools/real-journeys/:overlay/inventory.json', (req, res) => {
  const overlay = overlayNamed(req)
  if (!overlay) {
    answerNotFound(res)
    return
  }
  answerWithInventory(res, loadInventory(overlay), (rows) => res.json(rows))
})

router.post('/tools/real-journeys/:overlay/seed', async (req, res) => {
  const overlay = overlayNamed(req)
  if (!overlay?.seeds) {
    answerNotFound(res)
    return
  }
  let outcome
  try {
    outcome = await seedExamples({ overlay, cookieHeader: req.headers.cookie })
  } catch (error) {
    console.error(`Seeding overlay ${overlay.id} did not run`, error)
    answerFailure(res, `Seeding overlay ${overlay.id} did not run`)
    return
  }
  res.append('Set-Cookie', outcome.setCookies)
  if (outcome.failure) {
    answerFailure(res, outcome.failure)
    return
  }
  res.redirect(overlay.setBase)
})

module.exports = router
