const govukPrototypeKit = require('govuk-prototype-kit')
const router = govukPrototypeKit.requests.setupRouter()
const { LAYOUT_LIBRARY_PATH } = require('./vendor')
const {
  buildFlowGraph,
  takeRequestFor
} = require('../lib/real-journeys/inventory')
const { runningOverlays } = require('../lib/real-journeys/runtime-record')
const { seedExamples } = require('../lib/real-journeys/seeding')
const {
  kitOnlyNamesOf,
  readInventory,
  ownPagesOf
} = require('../lib/real-journeys/overlay-pages')
const {
  readContentJourney,
  hasContentJourney,
  GitHistoryUnreadableError,
  contentRepoRoot
} = require('../lib/real-journeys/content-journey-read')
const { ledgerPageOf } = require('../lib/real-journeys/ledger-page')
const { readSeededPageForm } = require('../lib/real-journeys/page-form')
const { readRegistry, setOf, hubOf } = require('../lib/real-journeys/registry')

const overlayNamed = (req) =>
  runningOverlays().find((overlay) => overlay.id === req.params.overlay)

const takeableRowOf = (overlay, pageId) => {
  const hub = hubOf(readRegistry(), overlay.frontend, overlay.set)
  return [...(readInventory(overlay).rows ?? []), hub].find(
    ({ id }) => id === pageId
  )
}

const pageViewsOf = (overlay, rows, ownPages) =>
  rows.map((row) => ({
    ...row,
    taken: ownPages.taken.some(({ id }) => id === row.id),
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
  answerWithInventory(res, readInventory(overlay), (rows) => {
    const ownPages = ownPagesOf(overlay)
    res.render('tools/real-journey', {
      overlay,
      pages: pageViewsOf(overlay, rows, ownPages),
      ownPages,
      layoutLibraryPath: LAYOUT_LIBRARY_PATH,
      graphJson: JSON.stringify(diagramGraphsOf(rows)).replace(/</g, '\\u003c')
    })
  })
})

router.get('/tools/real-journeys/:overlay/inventory.json', (req, res) => {
  const overlay = overlayNamed(req)
  if (!overlay) {
    answerNotFound(res)
    return
  }
  answerWithInventory(res, readInventory(overlay), (rows) => res.json(rows))
})

router.get('/tools/real-journeys/:overlay/status.json', (req, res) => {
  const overlay = overlayNamed(req)
  if (!overlay) {
    answerNotFound(res)
    return
  }
  res.json({
    overlay: overlay.id,
    pin: overlay.pin,
    move: overlay.move ?? null
  })
})

router.get('/tools/real-journeys/:overlay/kit-only-fields.json', (req, res) => {
  const overlay = overlayNamed(req)
  if (!overlay) {
    answerNotFound(res)
    return
  }
  res.json(
    Object.fromEntries(
      ownPagesOf(overlay).taken.map((taken) => [
        taken.id,
        kitOnlyNamesOf(taken)
      ])
    )
  )
})

router.get('/tools/real-journeys/:overlay/adopt/:journey.json', (req, res) => {
  const overlay = overlayNamed(req)
  const journeyId = req.params.journey
  const repoRoot = contentRepoRoot()
  if (
    !overlay ||
    journeyId === overlay.id ||
    !hasContentJourney({ repoRoot, journeyId })
  ) {
    answerNotFound(res)
    return
  }
  try {
    res.json(readContentJourney({ journeyId, repoRoot }))
  } catch (error) {
    if (error instanceof GitHistoryUnreadableError) {
      console.warn(
        `Overlay ${overlay.id}: the git history of the content journey ${journeyId} cannot be read`,
        error
      )
      res
        .status(503)
        .type('text/plain')
        .send('The prototype git history cannot be read')
      return
    }
    console.warn(
      `Overlay ${overlay.id}: the content journey ${journeyId} could not be read`,
      error
    )
    answerFailure(res, `The content journey ${journeyId} could not be read`)
  }
})

router.get('/tools/real-journeys/:overlay/ledger', (req, res) => {
  const overlay = overlayNamed(req)
  if (!overlay) {
    answerNotFound(res)
    return
  }
  res.render('tools/ledger', { overlay, ledger: ledgerPageOf(overlay) })
})

router.get(
  '/tools/real-journeys/:overlay/pages/:page/form.json',
  async (req, res) => {
    const overlay = overlayNamed(req)
    const row = overlay ? takeableRowOf(overlay, req.params.page) : undefined
    if (!row || !overlay.seeds) {
      answerNotFound(res)
      return
    }
    try {
      const outcome = await readSeededPageForm({ overlay, row, seedExamples })
      if (outcome.refusal) {
        res.status(422).json(outcome.refusal)
        return
      }
      res.json({
        overlay: overlay.id,
        set: overlay.set,
        pin: overlay.pin,
        checkoutDir: overlay.checkoutDir,
        flow: setOf(readRegistry(), overlay.frontend, overlay.set).flow,
        page: {
          id: row.id,
          slug: row.slug,
          ...(row.location && { location: row.location })
        },
        seeded: outcome.seeded,
        form: outcome.form
      })
    } catch (error) {
      console.warn(
        `Reading the form of ${req.params.page} for overlay ${overlay.id} failed`,
        error
      )
      answerFailure(res, `The form of ${req.params.page} could not be read`)
    }
  }
)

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
    console.warn(`Seeding overlay ${overlay.id} did not run`, error)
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
