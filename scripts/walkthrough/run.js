const { execFileSync, spawnSync } = require('child_process')
const fs = require('fs')
const path = require('path')
const { parseWalkthroughArgs, handoffOf, USAGE } = require('./options')
const {
  HEROKU_JOURNEY_ID,
  readHandoffPlan,
  readPlan,
  unknownJourneys
} = require('./plan')
const { paceFromEnv } = require('./pace')
const { exitCodeOf, readVerdict, summaryLines } = require('./verdict')
const {
  copyTraceSets,
  handoffTraceFolderOf,
  traceFolderOf
} = require('./trace-sets')
const { writeHandoffRecord } = require('./handoff-record')
const { journeyHandoffs, loadJourney } = require('../../app/lib/journey-engine')
const { tagCommit } = require('../../app/lib/journey-engine/history')
const { listOverlays } = require('../../app/lib/real-journeys/manifest')
const { readRegistry } = require('../../app/lib/real-journeys/registry')
const { readLedger } = require('../../app/lib/real-journeys/ledger')
const {
  prototypeOnlyOf
} = require('../../app/lib/real-journeys/prototype-only')
const { copyMedia } = require('./demo/media')
const { buildDemoModel } = require('./demo/model')
const { renderDemoPage } = require('./demo/render')
const { pickFreePort } = require('../../app/lib/real-journeys/port-probe')
const {
  WALKTHROUGHS_DIR,
  SITE_DIR
} = require('../../app/lib/walkthroughs/site')
const {
  FIDELITY_FILE,
  table,
  writeSection
} = require('../lift-heroku/fidelity')

const ROOT = path.join(__dirname, '..', '..')
const PRODUCTION_SERVER = 'production'
const KIT_ONLY_SERVER = 'kit-only'
const STORIES_NEEDING_REAL_JOURNEYS = new Set(['base', 'smoke'])

const outputsIn = (walkthroughsDir) => ({
  tracesDir: path.join(walkthroughsDir, 'traces'),
  reportFile: path.join(walkthroughsDir, 'report.json'),
  resultsDir: path.join(walkthroughsDir, 'results')
})

const OUTPUTS = outputsIn(WALKTHROUGHS_DIR)

const currentCommit = () =>
  execFileSync('git', ['rev-parse', 'HEAD'], {
    cwd: ROOT,
    encoding: 'utf8'
  }).trim()

const readReport = () => {
  try {
    return JSON.parse(fs.readFileSync(OUTPUTS.reportFile, 'utf8'))
  } catch (error) {
    console.warn(
      `The report at ${OUTPUTS.reportFile} could not be read: ${error.message}`
    )
    return null
  }
}

const journeysToWalk = (plan, only) =>
  plan.filter((journey) => only.length === 0 || only.includes(journey.id))

const serverFor = async (plan) => {
  const needsRealJourneys = plan.some((journey) =>
    journey.stories.some((story) =>
      STORIES_NEEDING_REAL_JOURNEYS.has(story.kind)
    )
  )
  return {
    mode: needsRealJourneys ? PRODUCTION_SERVER : KIT_ONLY_SERVER,
    port: await pickFreePort()
  }
}

const playwrightEnv = ({ journeys, handoff, fast, server }) => ({
  ...process.env,
  WALKTHROUGH_ONLY: journeys.join(','),
  WALKTHROUGH_HANDOFF: handoff ?? '',
  WALKTHROUGH_PACE: fast
    ? 'fast'
    : paceFromEnv(process.env.WALKTHROUGH_PACE).name,
  WALKTHROUGH_OUTPUT: OUTPUTS.resultsDir,
  WALKTHROUGH_REPORT: OUTPUTS.reportFile,
  WALKTHROUGH_SERVER: server.mode,
  WALKTHROUGH_PORT: String(server.port)
})

const commitFolderOf = (commit) => (journeyId) =>
  traceFolderOf(journeyId, commit)

const handoffFolderOf = (tag) => (journeyId) =>
  handoffTraceFolderOf(journeyId, handoffOf(tag).date)

const removeOutputsOfThisRun = (
  plan,
  {
    walkthroughsDir = WALKTHROUGHS_DIR,
    commit = currentCommit(),
    folderOf = commitFolderOf(commit)
  } = {}
) => {
  const { tracesDir, reportFile, resultsDir } = outputsIn(walkthroughsDir)
  fs.rmSync(resultsDir, { recursive: true, force: true })
  fs.rmSync(reportFile, { force: true })
  for (const journey of plan) {
    fs.rmSync(path.join(tracesDir, folderOf(journey.id)), {
      recursive: true,
      force: true
    })
  }
}

const runPlaywright = ({ options, plan, server }) => {
  removeOutputsOfThisRun(
    plan,
    options.handoff ? { folderOf: handoffFolderOf(options.handoff) } : {}
  )
  fs.mkdirSync(WALKTHROUGHS_DIR, { recursive: true })
  return spawnSync(
    'npx',
    ['playwright', 'test', '--config', 'playwright.walkthrough.config.js'],
    {
      cwd: ROOT,
      env: playwrightEnv({ ...options, server }),
      stdio: 'inherit'
    }
  )
}

const publish = ({ report, verdict, commit }) => {
  copyTraceSets({
    report,
    folderOf: commitFolderOf(commit),
    tracesRoot: OUTPUTS.tracesDir
  })
  const mediaOf = copyMedia({ report, siteDir: SITE_DIR })
  return renderDemoPage({
    model: buildDemoModel({
      verdict,
      commit,
      builtOn: new Date().toISOString().slice(0, 10),
      mediaOf
    }),
    siteDir: SITE_DIR
  })
}

const herokuFidelityRows = ({ plan, verdict, commit }) => {
  const planned = plan
    .find((journey) => journey.id === HEROKU_JOURNEY_ID)
    ?.stories.find((story) => story.kind === 'heroku')
  const walked = verdict.journeys
    .find((journey) => journey.id === HEROKU_JOURNEY_ID)
    ?.stories.find((story) => story.slug === planned?.slug)
  if (!planned || !walked) {
    return []
  }
  return [
    [
      planned.version,
      `\`${planned.startPath}\``,
      walked.outcome,
      String(walked.pagesReached),
      `\`${traceFolderOf(HEROKU_JOURNEY_ID, commit)}\``
    ]
  ]
}

const citeHerokuWalk = ({
  plan,
  verdict,
  commit,
  fidelityFile = path.join(ROOT, FIDELITY_FILE)
}) => {
  const rows = herokuFidelityRows({ plan, verdict, commit })
  if (rows.length === 0) {
    return
  }
  const text = fs.readFileSync(fidelityFile, 'utf8')
  const cited = writeSection(
    text,
    'heroku',
    table(
      ['Version', 'Start route', 'Outcome', 'Pages reached', 'Trace set'],
      rows
    ),
    { prefix: 'walkthrough' }
  )
  fs.writeFileSync(fidelityFile, cited)
}

const openDemo = (file) => {
  console.info(`The demo page is at ${file}`)
  spawnSync('open', [file], { stdio: 'inherit' })
}

const overlayOfSet = (set) =>
  listOverlays(readRegistry()).find(
    (overlay) => overlay.set === set && !overlay.error
  )

const recordHandoffWalk = ({ tag, set, tagCommitSha }) => {
  const { journeyId, date } = handoffOf(tag)
  const overlay = overlayOfSet(set)
  writeHandoffRecord({
    traceFolder: path.join(
      OUTPUTS.tracesDir,
      handoffTraceFolderOf(journeyId, date)
    ),
    handoff: { tag, tagCommit: tagCommitSha, journeyId, date, set },
    handedOver: journeyHandoffs(loadJourney(journeyId)),
    ledger: overlay ? readLedger(overlay) : undefined,
    prototypeOnly: overlay ? prototypeOnlyOf(overlay) : undefined
  })
}

const walkHandoff = async (options) => {
  const { journeyId, date } = handoffOf(options.handoff)
  const tagCommitSha = tagCommit(journeyId, date)
  if (!tagCommitSha) {
    console.error(
      `Git has no tag ${options.handoff}. Fetch the tags with "git fetch --tags", or hand the page over first.`
    )
    return 1
  }
  const plan = readHandoffPlan({ journeyId, date })
  runPlaywright({
    options,
    plan,
    server: { mode: KIT_ONLY_SERVER, port: await pickFreePort() }
  })
  const verdict = readVerdict(readReport(), {
    expectedJourneys: [journeyId]
  })
  console.info(summaryLines(verdict).join('\n'))
  if (!verdict.crashed) {
    copyTraceSets({
      report: readReport(),
      folderOf: handoffFolderOf(options.handoff),
      tracesRoot: OUTPUTS.tracesDir
    })
    recordHandoffWalk({
      tag: options.handoff,
      set: options.set,
      tagCommitSha
    })
  } else {
    console.error(
      `The walk crashed, so handoff.json, ledger.json and prototype-only.json were not written for ${options.handoff}.`
    )
  }
  return exitCodeOf(verdict)
}

const walkthrough = async (argv) => {
  const { options, problems } = parseWalkthroughArgs(argv)
  if (options.help || problems.length > 0) {
    console.info(problems.concat(USAGE).join('\n'))
    return problems.length > 0 ? 1 : 0
  }
  if (options.handoff) {
    return walkHandoff(options)
  }
  if (options.show) {
    openDemo(path.join(SITE_DIR, 'index.html'))
    return 0
  }
  const fullPlan = readPlan()
  const missing = unknownJourneys(fullPlan, options.journeys)
  if (missing.length > 0) {
    console.info(`There is no journey called ${missing.join(', ')} to walk.`)
    return 1
  }
  const plan = journeysToWalk(fullPlan, options.journeys)
  runPlaywright({ options, plan, server: await serverFor(plan) })
  const report = readReport()
  const verdict = readVerdict(report, { expectedJourneys: options.journeys })
  console.info(summaryLines(verdict).join('\n'))
  if (!verdict.crashed) {
    const commit = currentCommit()
    const file = publish({ report, verdict, commit })
    citeHerokuWalk({ plan, verdict, commit })
    if (options.open) {
      openDemo(file)
    }
  }
  return exitCodeOf(verdict)
}

module.exports = {
  walkthrough,
  serverFor,
  playwrightEnv,
  removeOutputsOfThisRun,
  herokuFidelityRows,
  citeHerokuWalk
}
