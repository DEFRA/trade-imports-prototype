const fs = require('fs')
const path = require('path')
const { REPO_ROOT } = require('../journey-engine/history')
const {
  isPlainName,
  pictureFileIn
} = require('../journey-engine/snapshot-record')
const {
  GBN_REFERENCE_FORMAT,
  CHED_REFERENCE_FORMAT
} = require('../converted-heroku/draft-reference')

const RECORD_FILE = path.join(REPO_ROOT, 'conversion-check.json')
const RESULT_FILE_NAME = 'result.json'
const PICTURE_DIFFERENCE_LIMIT = 0.01
const DECISION_OUTCOMES = ['accepted', 'sentBack']

/**
 * Whether two pages' texts are the same once every notification reference in
 * each, in the GBN format (`GBN-AG-26-ABC123`) or the CHED format
 * (`GB.2026.7123456 - CHEDA`), is read as one fixed reference of its format.
 * A reference in the CHED format keeps its type suffix.
 *
 * @param {string} text one page's text
 * @param {string} otherText the other page's text
 * @returns {boolean}
 */
const isSameTextApartFromNotificationReferences = (text, otherText) => {
  const asFixedReferences = (pageText) =>
    [GBN_REFERENCE_FORMAT, CHED_REFERENCE_FORMAT].reduce(
      (masked, format) =>
        masked.replace(new RegExp(format.source, 'gi'), format.maskReplacement),
      pageText
    )
  return asFixedReferences(text) === asFixedReferences(otherText)
}

const readConversionRecord = (file = RECORD_FILE) => {
  const record = JSON.parse(fs.readFileSync(file, 'utf8'))
  return { pairs: record.pairs ?? [], decisions: record.decisions ?? [] }
}

const isPath = (value) => typeof value === 'string' && value.startsWith('/')

const pathProblems = (named, object, keys, { prefix = '', required }) =>
  keys
    .filter(
      (key) => (required || object[key] !== undefined) && !isPath(object[key])
    )
    .map(
      (key) =>
        `${named} needs ${prefix}${key} to be a path that starts with "/".`
    )

const setUpProblems = (named, setUp) =>
  setUp === undefined
    ? []
    : pathProblems(
        named,
        setUp,
        ['liftedStart', 'liftedEnd', 'convertedStart', 'convertedEnd'],
        { prefix: 'setUp.', required: true }
      )

const isNonEmptyText = (text) => typeof text === 'string' && text.trim() !== ''

const followProblems = (named, follow) =>
  follow === undefined ||
  isNonEmptyText(follow) ||
  (Array.isArray(follow) && follow.length > 0 && follow.every(isNonEmptyText))
    ? []
    : [`${named} needs follow to be the text of a link, or a list of them.`]

const pressProblems = (named, press) =>
  press === undefined || isNonEmptyText(press)
    ? []
    : [`${named} needs press to be the text of a button.`]

const walkProblems = (pair, walk) => {
  const named = `Pair "${pair.id}" walk "${walk.name}"`
  return [
    ...(walk.name ? [] : [`Pair "${pair.id}" has a walk with no name.`]),
    ...pathProblems(named, walk, ['liftedStart', 'convertedStart'], {
      required: true
    }),
    ...pathProblems(named, walk, ['liftedEnd', 'convertedEnd'], {
      required: false
    }),
    ...(walk.postcodes === undefined || Array.isArray(walk.postcodes)
      ? []
      : [`${named} needs postcodes to be a list.`]),
    ...setUpProblems(named, walk.setUp),
    ...followProblems(named, walk.follow),
    ...pressProblems(named, walk.press)
  ]
}

const pairProblems = (pair) => {
  if (typeof pair.id !== 'string' || !isPlainName(pair.id)) {
    return [
      `A pair needs an id of letters, digits, "-" and "_", not "${pair.id}".`
    ]
  }
  if (!Array.isArray(pair.walks) || pair.walks.length === 0) {
    return [`Pair "${pair.id}" has no walks.`]
  }
  return pair.walks.flatMap((walk) => walkProblems(pair, walk))
}

const recordProblems = (record) => record.pairs.flatMap(pairProblems)

const sameWalkAndStep = (decision, page) =>
  decision.pairId === page.pairId &&
  decision.walk === page.walk &&
  (decision.postcode ?? null) === (page.postcode ?? null) &&
  decision.step === page.step

const decisionStillApplies = (decision, page) =>
  sameWalkAndStep(decision, page) &&
  isSameTextApartFromNotificationReferences(
    decision.madeOn.liftedText,
    page.liftedText
  ) &&
  isSameTextApartFromNotificationReferences(
    decision.madeOn.convertedText,
    page.convertedText
  ) &&
  page.difference <= decision.madeOn.difference + PICTURE_DIFFERENCE_LIMIT

const pageStatusOf = (page, decisions) => {
  if (page.outcome !== 'failed') {
    return page.outcome
  }
  const decision = decisions.find((candidate) =>
    decisionStillApplies(candidate, page)
  )
  if (!decision) {
    return 'undecided'
  }
  return decision.outcome
}

const decisionOn = ({ page, outcome, decidedOn }) => ({
  pairId: page.pairId,
  walk: page.walk,
  postcode: page.postcode ?? null,
  step: page.step,
  liftedPath: page.liftedPath,
  convertedPath: page.convertedPath,
  outcome,
  decidedOn,
  madeOn: {
    liftedText: page.liftedText,
    convertedText: page.convertedText,
    difference: page.difference
  }
})

const writeDecision = ({ file = RECORD_FILE, page, outcome, decidedOn }) => {
  if (!DECISION_OUTCOMES.includes(outcome)) {
    throw new Error(
      `"${outcome}" is not a decision: use ${DECISION_OUTCOMES.join(' or ')}.`
    )
  }
  const record = readConversionRecord(file)
  const decisions = [
    ...record.decisions.filter((decision) => !sameWalkAndStep(decision, page)),
    decisionOn({ page, outcome, decidedOn })
  ]
  fs.writeFileSync(
    file,
    `${JSON.stringify({ ...record, decisions }, null, 2)}\n`
  )
}

const readRunResult = (resultDir) => {
  const file = path.join(resultDir, RESULT_FILE_NAME)
  return fs.existsSync(file) ? JSON.parse(fs.readFileSync(file, 'utf8')) : null
}

const resultPictureFile = ({ resultDir, pairId, fileName }) =>
  isPlainName(pairId)
    ? pictureFileIn(path.join(resultDir, pairId), fileName)
    : null

const wallModel = ({ result, decisions }) => {
  const failed = result.pages
    .filter((page) => page.outcome === 'failed')
    .map((page) => ({ ...page, status: pageStatusOf(page, decisions) }))
  const withStatus = (status) => failed.filter((page) => page.status === status)
  return {
    undecided: withStatus('undecided'),
    accepted: withStatus('accepted'),
    sentBack: withStatus('sentBack')
  }
}

module.exports = {
  RECORD_FILE,
  RESULT_FILE_NAME,
  PICTURE_DIFFERENCE_LIMIT,
  DECISION_OUTCOMES,
  isSameTextApartFromNotificationReferences,
  readConversionRecord,
  recordProblems,
  pageStatusOf,
  writeDecision,
  readRunResult,
  resultPictureFile,
  wallModel
}
