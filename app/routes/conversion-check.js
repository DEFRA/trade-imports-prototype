const govukPrototypeKit = require('govuk-prototype-kit')
const { requireFromKit } = require('../lib/kit-modules')
const { servePicture } = require('./serve-picture')
const { canMarkHandoffs } = require('../lib/journey-engine')
const { today } = require('../lib/journey-engine/handoff-marks')
const {
  DECISION_OUTCOMES,
  RECORD_FILE,
  readConversionRecord,
  readRunResult,
  resultPictureFile,
  wallModel,
  writeDecision
} = require('../lib/heroku/conversion-check')
const { CONVERSION_CHECK_DIR } = require('../lib/walkthroughs/site')

const WALL_URL = '/tools/conversion-check'

const pictureUrlsOf = (page) =>
  Object.fromEntries(
    Object.entries(page.pictures).map(([side, fileName]) => [
      side,
      `${WALL_URL}/pictures/${page.pairId}/${fileName}`
    ])
  )

const withPictureUrls = (pages) =>
  pages.map((page) => ({ ...page, pictureUrls: pictureUrlsOf(page) }))

const createConversionCheckRouter = ({
  isOffered = canMarkHandoffs,
  recordFile = RECORD_FILE,
  resultDir = CONVERSION_CHECK_DIR
} = {}) => {
  const router = govukPrototypeKit.requests.setupRouter()
  const readForm = requireFromKit('express').urlencoded({ extended: false })

  router.use(WALL_URL, (req, res, next) => {
    if (!isOffered()) {
      console.warn(
        `Refused a request on ${req.originalUrl}: the conversion check is not offered here`
      )
      res.status(404).type('text/plain').send('Not available here')
      return
    }
    next()
  })

  router.get(WALL_URL, (req, res) => {
    const result = readRunResult(resultDir)
    if (!result) {
      res.render('tools/conversion-check', { wall: null })
      return
    }
    const wall = wallModel({
      result,
      decisions: readConversionRecord(recordFile).decisions
    })
    res.render('tools/conversion-check', {
      ranAt: result.ranAt,
      sideFailures: result.sideFailures ?? [],
      wall: {
        undecided: withPictureUrls(wall.undecided),
        accepted: withPictureUrls(wall.accepted),
        sentBack: withPictureUrls(wall.sentBack)
      }
    })
  })

  router.get(
    `${WALL_URL}/pictures/:pairId/:fileName`,
    servePicture({
      lookup: (params) => resultPictureFile({ ...params, resultDir }),
      logLabel: 'conversion-check picture'
    })
  )

  router.post(`${WALL_URL}/decisions`, readForm, (req, res) => {
    const { pairId, pageId, outcome } = req.body
    if (!DECISION_OUTCOMES.includes(outcome)) {
      console.warn(
        `Refused a decision on pair ${pairId}, page ${pageId}: "${outcome}" is not accepted or sentBack`
      )
      res.status(400).type('text/plain').send('Not a decision')
      return
    }
    const page = readRunResult(resultDir)?.pages.find(
      (candidate) =>
        candidate.outcome === 'failed' &&
        candidate.pairId === pairId &&
        candidate.pageId === pageId
    )
    if (!page) {
      console.warn(
        `Refused a decision on pair ${pairId}, page ${pageId}: the last run holds no such failing page`
      )
      res.status(404).type('text/plain').send('Not found')
      return
    }
    try {
      writeDecision({
        file: recordFile,
        page,
        outcome,
        decidedOn: today()
      })
    } catch (error) {
      console.error(
        `Could not write the decision on pair ${pairId}, walk ${page.walk}, step ${page.step}`,
        error
      )
      res.status(500).type('text/plain').send('The decision was not saved')
      return
    }
    console.info(
      `Decision on pair ${pairId}, walk ${page.walk}, postcode ${page.postcode ?? 'none'}, step ${page.step}: ${outcome}`
    )
    res.redirect(WALL_URL)
  })

  return router
}

module.exports = createConversionCheckRouter()
module.exports.createConversionCheckRouter = createConversionCheckRouter
