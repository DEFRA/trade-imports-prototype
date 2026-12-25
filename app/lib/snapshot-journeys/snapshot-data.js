const fs = require('fs')
const {
  SNAPSHOTS_DIR,
  journeyReferenceLists,
  newestSnapshotJourney,
  prototypeFileOf,
  journeyStylesheet
} = require('../journey-engine/snapshot-record')

const ASSETS_FOLDER = 'app/assets'

const unreadableList = ({ journeyId, listName, file, reason }) =>
  new Error(
    `Snapshot journey ${journeyId} cannot read its reference list ${listName}: ${reason} (${file ?? 'no file recorded'}).`
  )

const readListFile = ({ journeyId, listName, file }) => {
  try {
    return JSON.parse(fs.readFileSync(file, 'utf8'))
  } catch (error) {
    const reason =
      error.code === 'ENOENT' ? 'the file is missing' : 'the file is not JSON'
    throw unreadableList({ journeyId, listName, file, reason })
  }
}

/**
 * The entries of one reference list of a snapshot journey, as its data file
 * holds them.
 *
 * @throws {Error} naming the journey, the list and the file, when the record
 * does not name the list, or its file is missing or is not JSON
 * @returns {Array<object>}
 */
function referenceListOf({
  journeyId,
  listName,
  snapshotsDir = SNAPSHOTS_DIR
}) {
  const listFile = journeyReferenceLists(journeyId, snapshotsDir)[listName]
  if (!listFile) {
    throw unreadableList({
      journeyId,
      listName,
      reason: 'the record does not name the list'
    })
  }
  return readListFile({
    journeyId,
    listName,
    file: prototypeFileOf(snapshotsDir, listFile)
  })
}

/**
 * The entries of one reference list of the newest snapshot of a frontend, or
 * of one of its sets when `set` is given.
 *
 * @throws {Error} when no snapshot matches, or as `referenceListOf` does
 * @returns {Array<object>}
 */
function newestSnapshotList({
  frontend,
  set,
  listName,
  snapshotsDir = SNAPSHOTS_DIR
}) {
  return referenceListOf({
    journeyId: newestSnapshotJourney({ frontend, set, snapshotsDir }),
    listName,
    snapshotsDir
  })
}

const valueAt = (entry, dottedPath) =>
  dottedPath.split('.').reduce((node, key) => node?.[key], entry)

/**
 * The label a reference list gives a value: the entry whose value property
 * equals the value as a string, read at its label property. Both properties
 * are dotted paths. Undefined when no entry holds the value.
 *
 * @returns {string | undefined}
 */
function listLabelOf({
  journeyId,
  listName,
  valueProperty,
  labelProperty,
  value,
  snapshotsDir
}) {
  const entry = referenceListOf({ journeyId, listName, snapshotsDir }).find(
    (candidate) => String(valueAt(candidate, valueProperty)) === String(value)
  )
  return entry && valueAt(entry, labelProperty)
}

/**
 * The address a snapshot journey's own stylesheet is served at. Null for a
 * journey with no record and for a record that names none.
 *
 * @returns {string | null}
 */
function stylesheetAddressOf({ journeyId, snapshotsDir = SNAPSHOTS_DIR }) {
  const stylesheet = journeyStylesheet(journeyId, snapshotsDir)
  return stylesheet ? `/public${stylesheet.slice(ASSETS_FOLDER.length)}` : null
}

const LAYOUT_STYLESHEETS = {
  'converted-heroku': '/public/stylesheets/converted-heroku.css'
}

const snapshotFiltersOver = (snapshotsDir) => ({
  layoutStylesheet: (layout) => LAYOUT_STYLESHEETS[layout] ?? null,
  snapshotList: (journeyId, listName) =>
    referenceListOf({ journeyId, listName, snapshotsDir }),
  snapshotStylesheet: (journeyId) =>
    stylesheetAddressOf({ journeyId, snapshotsDir })
})

module.exports = {
  listLabelOf,
  newestSnapshotList,
  referenceListOf,
  snapshotFilters: snapshotFiltersOver(),
  snapshotFiltersOver,
  stylesheetAddressOf
}
