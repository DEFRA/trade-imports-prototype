const fs = require('fs')
const path = require('path')

const SNAPSHOTS_DIR = path.join(__dirname, '../../../snapshots')
const PICTURE_URL_PATTERN = '/snapshot-pictures/:journeyId/:fileName'

const REPORT_PICTURE_URL_PATTERN =
  '/snapshot-pictures/:journeyId/moves/:reportId/:fileName'

const REAL_CHANGES_PICTURE_URL_PATTERN =
  '/snapshot-pictures/:journeyId/real-changes/:fileName'

const PLAIN_NAME = '[A-Za-z0-9][A-Za-z0-9_-]*'

const isPlainName = (name) => new RegExp(`^${PLAIN_NAME}$`).test(name)

const NOT_WORKED_OUT_BEHIND =
  'How far behind the frontend it is has not been worked out yet.'

const isPictureFileName = (fileName) =>
  new RegExp(`^${PLAIN_NAME}\\.[A-Za-z0-9]+$`).test(fileName)

/**
 * The file at a path the record gives from the prototype root, which holds
 * the snapshots folder.
 *
 * @returns {string}
 */
function prototypeFileOf(snapshotsDir, relativePath) {
  return path.join(snapshotsDir, '..', relativePath)
}

function readRecord(journeyId, snapshotsDir) {
  const file = path.join(snapshotsDir, journeyId, 'snapshot.json')
  return fs.existsSync(file) ? JSON.parse(fs.readFileSync(file, 'utf8')) : null
}

/**
 * The ids of the journeys that have a record under the snapshots folder.
 *
 * @param {string} [snapshotsDir]
 * @returns {string[]}
 */
const snapshotJourneyIds = (snapshotsDir = SNAPSHOTS_DIR) =>
  fs.existsSync(snapshotsDir)
    ? fs
        .readdirSync(snapshotsDir, { withFileTypes: true })
        .filter((entry) => entry.isDirectory())
        .map((entry) => entry.name)
        .filter((journeyId) => readRecord(journeyId, snapshotsDir))
    : []

const SHORT_COMMIT_LENGTH = 7

const shortCommitOf = (commit) => commit.slice(0, SHORT_COMMIT_LENGTH)

/**
 * Where the record says a journey was taken from: the frontend, the short and
 * full commit, and for a copy the journey it was copied from. Null for a
 * journey with no record.
 *
 * @returns {{ frontend: string, commit: string, shortCommit: string, copiedFrom: string | null } | null}
 */
function journeySource(journeyId, snapshotsDir = SNAPSHOTS_DIR) {
  const record = readRecord(journeyId, snapshotsDir)
  if (!record) {
    return null
  }
  return {
    frontend: record.source.frontend,
    commit: record.source.commit,
    shortCommit: shortCommitOf(record.source.commit),
    copiedFrom: record.copiedFrom?.journey ?? null
  }
}

/**
 * The "Not built yet" list tim wrote beside a journey's record: when it was
 * worked out and each item, with the last move's `built` and
 * `builtDifferently` entries when a move worked the list out. Null for a
 * journey with no record and for one whose list has not been worked out.
 *
 * @returns {{ workedOutAt: string, commit: string, shortCommit: string, items: object[], lastMove: { from: string, to: string, shortFrom: string, shortTo: string, built: object[], builtDifferently: object[] } | null } | null}
 */
function journeyNotBuiltYet(journeyId, snapshotsDir = SNAPSHOTS_DIR) {
  const file = path.join(snapshotsDir, journeyId, 'not-built-yet.json')
  if (!readRecord(journeyId, snapshotsDir) || !fs.existsSync(file)) {
    return null
  }
  const { workedOutAt, commit, items, lastMove } = JSON.parse(
    fs.readFileSync(file, 'utf8')
  )
  return {
    workedOutAt,
    commit,
    shortCommit: shortCommitOf(commit),
    items,
    lastMove: lastMove ? { ...lastMove, ...movedCommitsOf(lastMove) } : null
  }
}

/**
 * The snapshot journey of the latest take of a frontend, or of one of its
 * sets when `set` is given. A copy of a journey is never a take.
 *
 * @param {object} args
 * @param {string} args.frontend - The frontend the snapshot was taken from, such as `animals`
 * @param {string} [args.set] - The set the snapshot was taken of
 * @param {string} [args.snapshotsDir]
 * @returns {string} The journey id
 * @throws {Error} Naming the frontend, the set and the snapshots folder, when no snapshot matches
 */
function newestSnapshotJourney({
  frontend,
  set,
  snapshotsDir = SNAPSHOTS_DIR
}) {
  const takes = snapshotJourneyIds(snapshotsDir)
    .map((journeyId) => ({
      journeyId,
      record: readRecord(journeyId, snapshotsDir)
    }))
    .filter(({ record }) => !record.copiedFrom)
    .map(({ journeyId, record }) => ({ journeyId, source: record.source }))
    .filter(
      ({ source }) =>
        source.frontend === frontend && (!set || source.set === set)
    )
    .sort((first, second) =>
      second.source.takenAt.localeCompare(first.source.takenAt)
    )
  if (takes.length === 0) {
    const taken = set
      ? `set ${set} of the ${frontend} frontend`
      : `the ${frontend} frontend`
    throw new Error(`No snapshot of ${taken} in ${snapshotsDir}`)
  }
  return takes[0].journeyId
}

/**
 * The address a snapshot journey's picture file is served at.
 *
 * @returns {string}
 */
function snapshotPictureUrl({ journeyId, fileName }) {
  return PICTURE_URL_PATTERN.replace(':journeyId', journeyId).replace(
    ':fileName',
    fileName
  )
}

/**
 * The picture file a request names under snapshots/<journey>/pictures/.
 * Null when the journey id or file name is not a plain name, and when the
 * file is not there.
 *
 * @returns {string | null}
 */
function snapshotPictureFile({
  journeyId,
  fileName,
  snapshotsDir = SNAPSHOTS_DIR
}) {
  if (!isPlainName(journeyId)) {
    return null
  }
  return pictureFileIn(path.join(snapshotsDir, journeyId, 'pictures'), fileName)
}

/**
 * The address a picture kept in a move report is served at.
 *
 * @returns {string}
 */
function moveReportPictureUrl({ journeyId, reportId, fileName }) {
  return REPORT_PICTURE_URL_PATTERN.replace(':journeyId', journeyId)
    .replace(':reportId', reportId)
    .replace(':fileName', fileName)
}

/**
 * The picture file a request names under snapshots/<journey>/moves/<report>/.
 * Null when the journey id, report id or file name is not a plain name, and
 * when the file is not there.
 *
 * @returns {string | null}
 */
function moveReportPictureFile({
  journeyId,
  reportId,
  fileName,
  snapshotsDir = SNAPSHOTS_DIR
}) {
  if (!isPlainName(journeyId) || !isPlainName(reportId)) {
    return null
  }
  return pictureFileIn(
    moveReportDirOf(snapshotsDir, journeyId, reportId),
    fileName
  )
}

function pictureFileIn(folder, fileName) {
  if (!isPictureFileName(fileName)) {
    return null
  }
  const file = path.join(folder, fileName)
  return fs.existsSync(file) ? file : null
}

/**
 * The address a picture kept in a journey's real-changes report is served at.
 *
 * @returns {string}
 */
function realChangesPictureUrl({ journeyId, fileName }) {
  return REAL_CHANGES_PICTURE_URL_PATTERN.replace(
    ':journeyId',
    journeyId
  ).replace(':fileName', fileName)
}

const realChangesDirOf = (snapshotsDir, journeyId) =>
  path.join(snapshotsDir, journeyId, 'real-changes')

/**
 * The picture file a request names under snapshots/<journey>/real-changes/.
 * Null when the journey id or file name is not a plain name, and when the
 * file is not there.
 *
 * @returns {string | null}
 */
function realChangesPictureFile({
  journeyId,
  fileName,
  snapshotsDir = SNAPSHOTS_DIR
}) {
  if (!isPlainName(journeyId)) {
    return null
  }
  return pictureFileIn(realChangesDirOf(snapshotsDir, journeyId), fileName)
}

function moveReportDataOf(journeyId, reportId, snapshotsDir) {
  if (!isPlainName(journeyId) || !isPlainName(reportId)) {
    return null
  }
  const file = path.join(
    moveReportDirOf(snapshotsDir, journeyId, reportId),
    'report.json'
  )
  return fs.existsSync(file) ? JSON.parse(fs.readFileSync(file, 'utf8')) : null
}

function movedCommitsOf(report) {
  return {
    shortFrom: shortCommitOf(report.from),
    shortTo: shortCommitOf(report.to)
  }
}

const movesDirOf = (snapshotsDir, journeyId) =>
  path.join(snapshotsDir, journeyId, 'moves')

const moveReportDirOf = (snapshotsDir, journeyId, reportId) =>
  path.join(movesDirOf(snapshotsDir, journeyId), reportId)

/**
 * The reports of the moves a journey has kept, the move made last first, by
 * the time each report records and not by its id. Empty for a journey with no
 * record and for one never moved.
 *
 * @returns {Array<{ id: string, from: string, to: string, shortFrom: string, shortTo: string, movedAt: string }>}
 */
function journeyMoveReports(journeyId, snapshotsDir = SNAPSHOTS_DIR) {
  const movesDir = movesDirOf(snapshotsDir, journeyId)
  if (!readRecord(journeyId, snapshotsDir) || !fs.existsSync(movesDir)) {
    return []
  }
  return fs
    .readdirSync(movesDir, { withFileTypes: true })
    .filter((entry) => entry.isDirectory())
    .map((entry) => ({
      id: entry.name,
      report: moveReportDataOf(journeyId, entry.name, snapshotsDir)
    }))
    .filter(({ report }) => report)
    .map(({ id, report }) => ({
      id,
      from: report.from,
      to: report.to,
      ...movedCommitsOf(report),
      movedAt: report.movedAt
    }))
    .sort((first, second) => second.movedAt.localeCompare(first.movedAt))
}

function reportedPageOf(pictureUrlOfFile, entry) {
  const pictureUrlOf = (fileName) =>
    fileName ? pictureUrlOfFile(fileName) : null
  return {
    ...entry,
    oldPictureUrl: pictureUrlOf(entry.oldPicture),
    newPictureUrl: pictureUrlOf(entry.newPicture)
  }
}

/**
 * One move report of a journey: when it moved, the commits, the counts, the
 * clashes on journey.yaml and each reported page with its outcome, its
 * clashes and the addresses of its old and new picture (null where it has
 * none). Null for a journey with no record, a report id that is not a plain
 * name and a report that is not there.
 *
 * @returns {object | null}
 */
function journeyMoveReport(journeyId, reportId, snapshotsDir = SNAPSHOTS_DIR) {
  const report = readRecord(journeyId, snapshotsDir)
    ? moveReportDataOf(journeyId, reportId, snapshotsDir)
    : null
  if (!report) {
    return null
  }
  return {
    id: reportId,
    ...report,
    ...movedCommitsOf(report),
    pageEntries: report.pageEntries.map((entry) =>
      reportedPageOf(
        (fileName) => moveReportPictureUrl({ journeyId, reportId, fileName }),
        entry
      )
    )
  }
}

/** Returns the real-changes report kept for a journey, or null when there is none. */
function journeyRealChanges(journeyId, snapshotsDir = SNAPSHOTS_DIR) {
  const file = path.join(
    realChangesDirOf(snapshotsDir, journeyId),
    'report.json'
  )
  if (!readRecord(journeyId, snapshotsDir) || !fs.existsSync(file)) {
    return null
  }
  const report = JSON.parse(fs.readFileSync(file, 'utf8'))
  return {
    ...report,
    shortRecordedCommit: shortCommitOf(report.recordedCommit),
    shortTipCommit: shortCommitOf(report.tipCommit),
    pages: report.pages.map((entry) =>
      reportedPageOf(
        (fileName) => realChangesPictureUrl({ journeyId, fileName }),
        entry
      )
    )
  }
}

function pictureUrlOf(journeyId, fileName) {
  return isPictureFileName(fileName)
    ? snapshotPictureUrl({ journeyId, fileName })
    : null
}

function errorStateMarkOf(journeyId, errorState) {
  return {
    messages: errorState.messages,
    pictureUrl: pictureUrlOf(journeyId, errorState.picture)
  }
}

/**
 * What the record beside a snapshot journey says about one page: whether the
 * page has not been seen rendered, which parts of its fields were not read
 * from source, the real rules the content engine cannot say, each with its
 * message, the address of the picture the tests rendered of the page (null
 * when it has none), and the error states the tests showed, each with its
 * messages and the address of its picture (null when it has none). Null for
 * a journey with no record and for a page the record does not name.
 *
 * @returns {object | null}
 */
function pageSnapshotMarks(journeyId, pageId, snapshotsDir = SNAPSHOTS_DIR) {
  const page = readRecord(journeyId, snapshotsDir)?.pages?.[pageId]
  if (!page) {
    return null
  }
  return {
    notSeenRendered: page.seenRendered === false,
    notReadFromSource: page.fieldsNotRead || [],
    rulesNotModelled: page.rulesNotModelled || [],
    pictureUrl: pictureUrlOf(journeyId, page.picture),
    errorStates: (page.errorStates || []).map((errorState) =>
      errorStateMarkOf(journeyId, errorState)
    )
  }
}

/**
 * The status cells the record holds for a laid-out page: each cell's name, the
 * session keys it counts, the state its page showed as sampled and, for each
 * state with one word, the name of the page's `text:` entry (`textName`) and
 * the classes it is drawn with. Empty for a journey with no record and a page
 * with none.
 *
 * @returns {Array<{name: string, kind: string, keys: string[], sampleState: string, states: object}>}
 */
function pageStatusCells(journeyId, pageId, snapshotsDir = SNAPSHOTS_DIR) {
  return readRecord(journeyId, snapshotsDir)?.pages?.[pageId]?.statusCells || []
}

/**
 * The session keys the status cells of every page in the record count, each
 * once. Empty for a journey with no record.
 *
 * @returns {string[]}
 */
function journeyStatusCellKeys(journeyId, snapshotsDir = SNAPSHOTS_DIR) {
  const keys = Object.values(
    readRecord(journeyId, snapshotsDir)?.pages ?? {}
  ).flatMap((page) => (page.statusCells ?? []).flatMap(({ keys }) => keys))
  return [...new Set(keys)]
}

/**
 * The reference lists the record names for a snapshot journey, each as the
 * list name and the path of its file from the prototype root. Empty for a
 * journey with no record.
 *
 * @returns {Record<string, string>}
 */
function journeyReferenceLists(journeyId, snapshotsDir = SNAPSHOTS_DIR) {
  return readRecord(journeyId, snapshotsDir)?.referenceLists ?? {}
}

/**
 * The path from the prototype root of the stylesheet the record names for a
 * snapshot journey. Null for a journey with no record and for a record with
 * none.
 *
 * @returns {string | null}
 */
function journeyStylesheet(journeyId, snapshotsDir = SNAPSHOTS_DIR) {
  return readRecord(journeyId, snapshotsDir)?.stylesheet ?? null
}

/**
 * The fields of a snapshot journey whose choices come from a reference list,
 * each with its form field name, the answer key its answer is shown under,
 * its list and the properties of a list entry that hold the posted value and
 * the shown label. Empty for a journey with no record.
 *
 * @returns {Array<{field: string, answerKey: string, list: string, valueProperty: string, labelProperty: string}>}
 */
function journeyListBackedFields(journeyId, snapshotsDir = SNAPSHOTS_DIR) {
  return Object.values(
    readRecord(journeyId, snapshotsDir)?.pages ?? {}
  ).flatMap((page) => page.listBackedFields ?? [])
}

module.exports = {
  SNAPSHOTS_DIR,
  isPlainName,
  pictureFileIn,
  journeyListBackedFields,
  journeyNotBuiltYet,
  journeySource,
  prototypeFileOf,
  journeyReferenceLists,
  journeyStylesheet,
  journeyStatusCellKeys,
  newestSnapshotJourney,
  snapshotJourneyIds,
  pageSnapshotMarks,
  pageStatusCells,
  snapshotPictureUrl,
  snapshotPictureFile,
  journeyMoveReport,
  journeyMoveReports,
  moveReportPictureFile,
  moveReportPictureUrl,
  journeyRealChanges,
  realChangesPictureFile,
  realChangesPictureUrl,
  NOT_WORKED_OUT_BEHIND,
  PICTURE_URL_PATTERN,
  REPORT_PICTURE_URL_PATTERN,
  REAL_CHANGES_PICTURE_URL_PATTERN
}
