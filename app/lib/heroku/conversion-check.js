const fs = require('fs')
const path = require('path')
const { REPO_ROOT } = require('../journey-engine/history')
const {
  isPlainName,
  pictureFileIn
} = require('../journey-engine/snapshot-record')

const RECORD_FILE = path.join(REPO_ROOT, 'conversion-check.json')
const RESULT_FILE_NAME = 'result.json'
const PICTURE_DIFFERENCE_LIMIT = 0.01
const DECISION_OUTCOMES = ['accepted', 'sentBack']

const readConversionRecord = (file = RECORD_FILE) => {
  const record = JSON.parse(fs.readFileSync(file, 'utf8'))
  return { pairs: record.pairs ?? [], decisions: record.decisions ?? [] }
}

const walkProblems = (pair, walk) => {
  const named = `Pair "${pair.id}" walk "${walk.name}"`
  return [
    ...(walk.name ? [] : [`Pair "${pair.id}" has a walk with no name.`]),
    ...(walk.liftedStart?.startsWith('/')
      ? []
      : [`${named} needs a liftedStart path that starts with "/".`]),
    ...(walk.convertedStart?.startsWith('/')
      ? []
      : [`${named} needs a convertedStart path that starts with "/".`]),
    ...['liftedEnd', 'convertedEnd'].flatMap((key) =>
      walk[key] === undefined || walk[key].startsWith('/')
        ? []
        : [`${named} needs ${key} to be a path that starts with "/".`]
    ),
    ...(walk.postcodes === undefined || Array.isArray(walk.postcodes)
      ? []
      : [`${named} needs postcodes to be a list.`])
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
  decision.madeOn.liftedText === page.liftedText &&
  decision.madeOn.convertedText === page.convertedText &&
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
  readConversionRecord,
  recordProblems,
  pageStatusOf,
  writeDecision,
  readRunResult,
  resultPictureFile,
  wallModel
}
