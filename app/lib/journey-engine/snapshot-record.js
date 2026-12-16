const fs = require('fs')
const path = require('path')

const SNAPSHOTS_DIR = path.join(__dirname, '../../../snapshots')
const PICTURE_URL_PATTERN = '/snapshot-pictures/:journeyId/:fileName'

const isPictureFileName = (fileName) =>
  /^[A-Za-z0-9][A-Za-z0-9_-]*\.[A-Za-z0-9]+$/.test(fileName)

function readRecord(journeyId, snapshotsDir) {
  const file = path.join(snapshotsDir, journeyId, 'snapshot.json')
  return fs.existsSync(file) ? JSON.parse(fs.readFileSync(file, 'utf8')) : null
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
  const plainName = /^[A-Za-z0-9][A-Za-z0-9_-]*$/
  if (!plainName.test(journeyId) || !isPictureFileName(fileName)) {
    return null
  }
  const file = path.join(snapshotsDir, journeyId, 'pictures', fileName)
  return fs.existsSync(file) ? file : null
}

function errorStateMarkOf(journeyId, errorState) {
  return {
    messages: errorState.messages,
    pictureUrl: isPictureFileName(errorState.picture)
      ? snapshotPictureUrl({ journeyId, fileName: errorState.picture })
      : null
  }
}

/**
 * What the record beside a snapshot journey says about one page: whether the
 * page has not been seen rendered, which parts of its fields were not read
 * from source, the real rules the content engine cannot say, each with its
 * message, and the error states the tests showed, each with its messages and
 * the address of its picture (null when it has none). Null for a journey
 * with no record and for a page the record does not name.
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

module.exports = {
  journeyStatusCellKeys,
  pageSnapshotMarks,
  pageStatusCells,
  snapshotPictureUrl,
  snapshotPictureFile,
  PICTURE_URL_PATTERN
}
