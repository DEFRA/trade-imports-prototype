const fs = require('fs')
const os = require('os')
const path = require('path')
const yaml = require('js-yaml')
const { loadJourney, CONTENT_DIR } = require('../app/lib/journey-engine/loader')
const { loadYaml } = require('../app/lib/journey-engine/yaml')

function makeTempDir(prefix) {
  return fs.mkdtempSync(path.join(os.tmpdir(), `${prefix}-`))
}

function removeTempDir(dir) {
  fs.rmSync(dir, { recursive: true, force: true })
}

function trackTempDirs() {
  const created = []
  return {
    tempDir(prefix) {
      const dir = makeTempDir(prefix)
      created.push(dir)
      return dir
    },
    track(dir) {
      created.push(dir)
    },
    removeAll() {
      created.splice(0).forEach(removeTempDir)
    }
  }
}

/**
 * A content folder laid out like content/, built from
 * { <journeyId>: { yaml, pages: { <pageId>: <markdown> } } }.
 */
function writeContentFolder(journeys) {
  const contentDir = makeTempDir('content')
  for (const [id, journey] of Object.entries(journeys)) {
    writeJourney(contentDir, id, journey)
  }
  return contentDir
}

function writeJourney(contentDir, id, { yaml, pages }) {
  const journeyDir = path.join(contentDir, id)
  fs.mkdirSync(path.join(journeyDir, 'pages'), { recursive: true })
  fs.writeFileSync(path.join(journeyDir, 'journey.yaml'), yaml)
  for (const [pageId, markdown] of Object.entries(pages)) {
    fs.writeFileSync(path.join(journeyDir, 'pages', `${pageId}.md`), markdown)
  }
}

/**
 * A small journey that loads: a start page, one radios question and a
 * summary page. `summaryRowCondition` is the YAML of the row's `when`.
 */
function loadableJourney(
  id,
  { optionLabel = 'Yes', summaryRowCondition } = {}
) {
  const rowWhen = summaryRowCondition
    ? `\n    when: ${summaryRowCondition}`
    : ''
  return {
    yaml: `id: ${id}
name: ${id}
start: start
summaryPage: summary
preview:
  data:
    choice: yes
pages:
  - id: start
    next: choice
  - id: choice
    field: choice
    sessionKey: choice
    next: summary
  - id: summary
`,
    pages: {
      start: '---\ntype: start\n---\n\n# Start\n',
      choice: `---
type: radios
options:
  - label: ${optionLabel}
    value: yes
errors:
  required: Select an option
---

# Pick one
`,
      summary: `---
type: check-answers
rows:
  - key: Choice
    value: '{{ choice }}'${rowWhen}
---

# Check your answers
`
    }
  }
}

/**
 * A small journey that loads around one page under test: a start page, the
 * page `under-test`, any `extraEntries` (journey.yaml entry lines) with their
 * `extraPages` files, and a summary page. `entry` is the page under test's
 * journey.yaml lines; `session` the journey's session keys.
 */
function journeyAroundPage(
  id,
  {
    entry = [],
    markdown,
    extraEntries = [],
    extraPages = {},
    session = [],
    journeyText = {}
  }
) {
  const indent = (lines) => lines.map((line) => `    ${line}`).join('\n')
  const extra = extraEntries.length ? `\n${extraEntries.join('\n')}` : ''
  const sessionYaml = session.length
    ? `session:\n${session.map((key) => `  - ${key}`).join('\n')}\n`
    : ''
  const textYaml = Object.keys(journeyText).length
    ? `text:\n${Object.entries(journeyText)
        .map(([name, words]) => `  ${name}: ${words}`)
        .join('\n')}\n`
    : ''
  return {
    yaml: `id: ${id}
name: ${id}
start: start
summaryPage: summary
${sessionYaml}${textYaml}pages:
  - id: start
    next: under-test
  - id: under-test
${indent(entry)}
    next: summary${extra}
  - id: summary
`,
    pages: {
      start: '---\ntype: start\n---\n\n# Start\n',
      'under-test': markdown,
      summary: '---\ntype: check-answers\n---\n\n# Check your answers\n',
      ...extraPages
    }
  }
}

function brokenJourney(id) {
  return {
    yaml: `id: ${id}
name: ${id}
start: nowhere
pages:
  - id: start
    next: missing-page
`,
    pages: { start: '---\ntype: start\n---\n\n# Start\n' }
  }
}

function readHerokuPagesVersions() {
  return loadYaml(
    fs.readFileSync(
      path.join(CONTENT_DIR, 'heroku-pages', 'versions.yaml'),
      'utf8'
    )
  )
}

const loadedJourneyFolders = trackTempDirs()

/**
 * Writes a journey around the page under test and loads it from a temp content
 * folder.
 */
function loadJourneyAroundPage(id, options) {
  const contentDir = writeContentFolder({
    [id]: journeyAroundPage(id, options)
  })
  loadedJourneyFolders.track(contentDir)
  return loadJourney(id, { contentDir })
}

/**
 * Writes a snapshot record under `snapshotsDir/<journeyId>/` and returns that
 * folder. `withPicturesFolder` also creates the folder the journey's pictures
 * are kept in.
 */
function writeSnapshotRecord(
  snapshotsDir,
  journeyId,
  record,
  { withPicturesFolder = false } = {}
) {
  const journeyDir = path.join(snapshotsDir, journeyId)
  fs.mkdirSync(journeyDir, { recursive: true })
  if (withPicturesFolder) {
    fs.mkdirSync(path.join(journeyDir, 'pictures'))
  }
  fs.writeFileSync(
    path.join(journeyDir, 'snapshot.json'),
    JSON.stringify(record)
  )
  return journeyDir
}

/**
 * The data of a move report as tim writes it: the commits, when it moved, the
 * counts, the clashes on journey.yaml and the reported pages.
 */
function moveReportData({
  from = 'a'.repeat(40),
  to = 'b'.repeat(40),
  movedAt = '2026-12-16T12:00:00.000Z',
  journeyClashes = [],
  pageEntries = [],
  pagesSummary = '0 took the new page, 0 stayed as you left them, 0 merged, 0 added, 0 removed, 0 unchanged.',
  notBuiltYetSummary = '0 not built yet, 0 built, 0 built differently.'
} = {}) {
  return {
    journey: 'plants',
    from,
    to,
    movedAt,
    pages: {
      unchanged: 0,
      takenNew: pageEntries.length,
      keptDesigner: 0,
      merged: 0,
      added: 0,
      removed: 0
    },
    pagesSummary,
    list: { notBuiltYet: 0, built: 0, builtDifferently: 0 },
    notBuiltYetSummary,
    journeyClashes,
    pageEntries
  }
}

function reportedPage(
  pageId,
  { oldPicture = null, newPicture = null, clashes = [] } = {}
) {
  return {
    pageId,
    outcome: 'takenNew',
    outcomeWords: 'Took the new page',
    followedPageId: null,
    clashes,
    oldPicture,
    newPicture
  }
}

/**
 * Writes a move report under `snapshotsDir/<journeyId>/moves/<reportId>/` as
 * tim writes one, with the picture files given by name, and returns that
 * folder.
 */
function writeMoveReport(
  snapshotsDir,
  journeyId,
  reportId,
  { report = moveReportData(), pictures = {} } = {}
) {
  const reportDir = path.join(snapshotsDir, journeyId, 'moves', reportId)
  fs.mkdirSync(reportDir, { recursive: true })
  fs.writeFileSync(path.join(reportDir, 'report.json'), JSON.stringify(report))
  Object.entries(pictures).forEach(([fileName, bytes]) =>
    fs.writeFileSync(path.join(reportDir, fileName), bytes)
  )
  return reportDir
}

/** Returns real-changes report data for a journey. */
function realChangesData({
  behind = 2,
  branch = 'main',
  recordedCommit = 'a'.repeat(40),
  tipCommit = 'b'.repeat(40),
  workedOutAt = '2026-12-16T12:00:00.000Z',
  flowChanged = false,
  unchangedPages = 0,
  pages = []
} = {}) {
  return {
    journey: 'plants',
    branch,
    recordedCommit,
    tipCommit,
    behind,
    workedOutAt,
    flowChanged,
    unchangedPages,
    pages
  }
}

function realChangesPage(
  pageId,
  {
    change = 'changed',
    items = [],
    requirements = [],
    oldPicture = null,
    newPicture = null
  } = {}
) {
  return { pageId, change, requirements, items, oldPicture, newPicture }
}

/** Writes a real-changes report and its pictures, and returns its folder. */
function writeRealChangesReport(
  snapshotsDir,
  journeyId,
  { report = realChangesData(), pictures = {} } = {}
) {
  const reportDir = path.join(snapshotsDir, journeyId, 'real-changes')
  fs.mkdirSync(reportDir, { recursive: true })
  fs.writeFileSync(path.join(reportDir, 'report.json'), JSON.stringify(report))
  Object.entries(pictures).forEach(([fileName, bytes]) =>
    fs.writeFileSync(path.join(reportDir, fileName), bytes)
  )
  return reportDir
}

/**
 * A snapshot record taken from a frontend's set at a time, written under the
 * snapshots folder as `writeSnapshotRecord` writes one.
 */
function writeTakenSnapshotRecord(
  snapshotsDir,
  journeyId,
  { frontend, set, takenAt },
  record = {}
) {
  return writeSnapshotRecord(snapshotsDir, journeyId, {
    ...record,
    source: { frontend, set, takenAt }
  })
}

/**
 * Writes `content` as JSON at `relativePath` from `prototypeRoot`, as a
 * snapshot journey's data file is kept.
 */
function writeSnapshotDataFile(prototypeRoot, relativePath, content) {
  const file = path.join(prototypeRoot, relativePath)
  fs.mkdirSync(path.dirname(file), { recursive: true })
  fs.writeFileSync(file, JSON.stringify(content))
}

const snapshotsDirOf = (prototypeRoot) => path.join(prototypeRoot, 'snapshots')

function writeTakenSnapshots(prototypeRoot, ...snapshots) {
  const snapshotsDir = snapshotsDirOf(prototypeRoot)
  for (const {
    journeyId,
    frontend = 'animals',
    set,
    takenAt,
    lists
  } of snapshots) {
    const dataFileOf = (listName) => `app/data/${journeyId}/${listName}.json`
    writeTakenSnapshotRecord(
      snapshotsDir,
      journeyId,
      { frontend, set, takenAt },
      {
        referenceLists: Object.fromEntries(
          Object.keys(lists).map((listName) => [listName, dataFileOf(listName)])
        )
      }
    )
    for (const [listName, content] of Object.entries(lists)) {
      writeSnapshotDataFile(prototypeRoot, dataFileOf(listName), content)
    }
  }
}

function writeRepoFile(repoRoot, relativePath, text) {
  const file = path.join(repoRoot, relativePath)
  fs.mkdirSync(path.dirname(file), { recursive: true })
  fs.writeFileSync(file, text)
}

/**
 * Writes a journey with one start page into a repo folder. `links`, `next`,
 * `back` and `guard` are the start page's, `header` and `text` the journey's,
 * each in the shape journey.yaml takes; `hook`, `hookTest` and `template` are
 * the journey's own code files.
 */
function writeJourneyFiles(
  repoRoot,
  id,
  {
    layout,
    basePath,
    links = [],
    next,
    back,
    guard,
    header,
    text,
    hook,
    hookTest,
    template
  }
) {
  const startPage = {
    id: 'start',
    links: links.map((goto) => ({ goto, text: 'Link' })),
    ...(next && { next }),
    ...(back && { back }),
    ...(guard && { guard })
  }
  const journey = {
    id,
    name: id,
    layout,
    ...(basePath && { basePath }),
    ...(header && { header }),
    ...(text && { text }),
    start: 'start',
    pages: [startPage]
  }
  writeRepoFile(repoRoot, `content/${id}/journey.yaml`, yaml.dump(journey))
  writeRepoFile(
    repoRoot,
    `content/${id}/pages/start.md`,
    '---\ntype: start\n---\n\n# Start\n'
  )
  if (hook) {
    writeRepoFile(repoRoot, `app/lib/${id}/hooks.js`, hook)
  }
  if (hookTest) {
    writeRepoFile(repoRoot, `app/lib/${id}/hooks.test.js`, hookTest)
  }
  if (template) {
    writeRepoFile(repoRoot, `app/views/${id}/page.html`, template)
  }
}

function removeLoadedJourneys() {
  loadedJourneyFolders.removeAll()
}

module.exports = {
  makeTempDir,
  removeTempDir,
  trackTempDirs,
  writeContentFolder,
  writeJourney,
  loadableJourney,
  journeyAroundPage,
  loadJourneyAroundPage,
  writeSnapshotRecord,
  moveReportData,
  realChangesData,
  realChangesPage,
  writeRealChangesReport,
  reportedPage,
  writeMoveReport,
  writeTakenSnapshotRecord,
  writeSnapshotDataFile,
  snapshotsDirOf,
  writeTakenSnapshots,
  writeRepoFile,
  writeJourneyFiles,
  removeLoadedJourneys,
  brokenJourney,
  readHerokuPagesVersions
}
