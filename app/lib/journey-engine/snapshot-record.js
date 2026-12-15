const fs = require('fs')
const path = require('path')

const SNAPSHOTS_DIR = path.join(__dirname, '../../../snapshots')

function readRecord(journeyId, snapshotsDir) {
  const file = path.join(snapshotsDir, journeyId, 'snapshot.json')
  return fs.existsSync(file) ? JSON.parse(fs.readFileSync(file, 'utf8')) : null
}

/**
 * What the record beside a snapshot journey says about one page: whether the
 * page has not been seen rendered, which parts of its fields were not read
 * from source, and the real rules the content engine cannot say, each with
 * its message. Null for a journey with no record and for a page the record
 * does not name.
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
    rulesNotModelled: page.rulesNotModelled || []
  }
}

module.exports = { pageSnapshotMarks }
