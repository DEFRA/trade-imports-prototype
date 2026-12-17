const govukPrototypeKit = require('govuk-prototype-kit')
const { requireFromKit } = require('../lib/kit-modules')
const realFrontends = require('../config/real-frontends.json')
const {
  runTimPrototype
} = require('../lib/snapshot-journeys/run-tim-prototype')
const { canMarkHandoffs } = require('../lib/journey-engine')
const { previewAddressOf } = require('../lib/journey-engine/flow')
const {
  loadJourneyForToolsPage
} = require('../lib/load-journey-for-tools-page')
const {
  journeyMoveReport,
  journeyMoveReports,
  journeyRealChanges,
  moveReportPictureFile,
  realChangesPictureFile,
  snapshotJourneyIds,
  snapshotPictureFile,
  PICTURE_URL_PATTERN,
  REAL_CHANGES_PICTURE_URL_PATTERN,
  REPORT_PICTURE_URL_PATTERN
} = require('../lib/journey-engine/snapshot-record')

const realJourneyIds = (frontends) =>
  Object.values(frontends.frontends).flatMap((frontend) =>
    Object.keys(frontend.sets)
  )

const servePicture =
  ({ lookup, logLabel, fieldsOf }) =>
  (req, res) => {
    const file = lookup(req.params)
    if (!file) {
      console.warn(
        `Refused ${logLabel}: ${fieldsOf(req.params)}, not a plain name or not there`
      )
      res.status(404).type('text/plain').send('Not found')
      return
    }
    res.sendFile(file)
  }

const createSnapshotToolsRouter = ({
  runTim = runTimPrototype,
  isOffered = canMarkHandoffs,
  journeyIds = realJourneyIds(realFrontends),
  snapshotsDir,
  contentDir
} = {}) => {
  const router = govukPrototypeKit.requests.setupRouter()
  const readForm = requireFromKit('express').urlencoded({ extended: false })

  router.get(
    PICTURE_URL_PATTERN,
    servePicture({
      lookup: (params) => snapshotPictureFile({ ...params, snapshotsDir }),
      logLabel: 'snapshot picture',
      fieldsOf: ({ journeyId, fileName }) =>
        `journey ${journeyId}, file ${fileName}`
    })
  )

  router.get(
    REPORT_PICTURE_URL_PATTERN,
    servePicture({
      lookup: (params) => moveReportPictureFile({ ...params, snapshotsDir }),
      logLabel: 'move report picture',
      fieldsOf: ({ journeyId, reportId, fileName }) =>
        `journey ${journeyId}, report ${reportId}, file ${fileName}`
    })
  )

  router.get(
    REAL_CHANGES_PICTURE_URL_PATTERN,
    servePicture({
      lookup: (params) => realChangesPictureFile({ ...params, snapshotsDir }),
      logLabel: 'real-changes picture',
      fieldsOf: ({ journeyId, fileName }) =>
        `journey ${journeyId}, file ${fileName}`
    })
  )

  const requireOffered = (req, res, next) => {
    if (!isOffered()) {
      console.warn(
        `Refused a request on ${req.originalUrl}: the snapshot tools are not offered here`
      )
      res.status(404).type('text/plain').send('Not available here')
      return
    }
    next()
  }

  router.use('/tools/snapshot', requireOffered)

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
    const outcome = await runTim({
      args: ['snapshot', journey, ...(commit ? ['--at', commit] : [])],
      description: `take a snapshot of ${journey} at ${commit || 'the branch tip'}`
    })
    res.render('tools/snapshot', {
      journeyIds,
      ...(outcome.ok ? { taken: outcome.result } : { refusal: outcome.message })
    })
  })

  const requireRecordedJourney = (req, res, next) => {
    if (!snapshotJourneyIds(snapshotsDir).includes(req.params.journey)) {
      console.warn(
        `Refused a request on ${req.path}: journey ${req.params.journey} has no record`
      )
      res.status(404).render('tools/journey-action', {
        journeyId: req.params.journey,
        refusal: `${req.params.journey} has no record of a real source.`
      })
      return
    }
    next()
  }

  const designerPageAddressOf = (journey, pageId) => {
    const page = journey.byId.get(pageId)
    return page ? previewAddressOf(page, { embed: true }) : null
  }

  const showMovePage = (req, res) => {
    const journeyId = req.params.journey
    const journey = loadJourneyForToolsPage(req, res, { contentDir })
    if (!journey) {
      return
    }
    const reports = journeyMoveReports(journeyId, snapshotsDir)
    const reportId = req.params.report ?? reports[0]?.id
    const report = reportId
      ? journeyMoveReport(journeyId, reportId, snapshotsDir)
      : null
    if (reportId && !report) {
      console.warn(
        `Refused a request on ${req.path}: journey ${journeyId} has no move report ${reportId}`
      )
      res.status(404).type('text/plain').send('Not found')
      return
    }
    res.render('tools/journey-move', {
      journey,
      report,
      otherReports: reports.filter(({ id }) => id !== reportId),
      designerPageAddresses: Object.fromEntries(
        (report?.pageEntries ?? []).map(({ pageId }) => [
          pageId,
          designerPageAddressOf(journey, pageId)
        ])
      )
    })
  }

  router.get(
    '/tools/journeys/:journey/move',
    requireRecordedJourney,
    showMovePage
  )

  router.get(
    '/tools/journeys/:journey/move/:report',
    requireRecordedJourney,
    showMovePage
  )

  router.get(
    '/tools/journeys/:journey/real-changes',
    requireRecordedJourney,
    (req, res) => {
      const journey = loadJourneyForToolsPage(req, res, { contentDir })
      if (!journey) {
        return
      }
      res.render('tools/journey-real-changes', {
        journey,
        realChanges: journeyRealChanges(req.params.journey, snapshotsDir),
        canWorkOutRealChanges: isOffered()
      })
    }
  )

  router.post(
    '/tools/journeys/:journey/real-changes',
    requireOffered,
    requireRecordedJourney,
    async (req, res) => {
      const journeyId = req.params.journey
      const outcome = await runTim({
        args: ['real-changes', journeyId],
        description: `work out the real changes to ${journeyId}`
      })
      if (outcome.ok) {
        res.redirect(`/tools/journeys/${journeyId}/real-changes`)
        return
      }
      res.render('tools/journey-action', {
        journeyId,
        refusal: outcome.message
      })
    }
  )

  router.post(
    '/tools/journeys/:journey/copy',
    requireOffered,
    requireRecordedJourney,
    readForm,
    async (req, res) => {
      const journeyId = req.params.journey
      const name = String(req.body.name || '').trim()
      const outcome = await runTim({
        args: ['copy', journeyId, name],
        description: `copy ${journeyId} to ${name}`
      })
      res.render('tools/journey-action', {
        journeyId,
        ...(outcome.ok
          ? { copied: outcome.result }
          : { refusal: outcome.message })
      })
    }
  )

  router.post(
    '/tools/journeys/:journey/not-built-yet',
    requireOffered,
    requireRecordedJourney,
    async (req, res) => {
      const journeyId = req.params.journey
      const outcome = await runTim({
        args: ['not-built-yet', journeyId],
        description: `work out what is not built yet for ${journeyId}`
      })
      if (outcome.ok) {
        res.redirect(`/tools/journeys/${journeyId}#not-built-yet`)
        return
      }
      res.render('tools/journey-action', {
        journeyId,
        refusal: outcome.message
      })
    }
  )

  return router
}

module.exports = createSnapshotToolsRouter()
module.exports.createSnapshotToolsRouter = createSnapshotToolsRouter
