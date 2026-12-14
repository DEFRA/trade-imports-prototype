const fs = require('fs')
const path = require('path')

const RECORD_FILE_NAME = 'runtime.json'
const RECORD_ENV = 'REAL_JOURNEYS_RECORD'

const recordFileIn = (cacheRoot) => path.join(cacheRoot, RECORD_FILE_NAME)

const writeRecordFile = (file, overlays) => {
  const pending = `${file}.pending`
  fs.writeFileSync(pending, `${JSON.stringify({ overlays }, null, 2)}\n`)
  fs.renameSync(pending, file)
}

const writeRuntimeRecord = (cacheRoot, overlays) => {
  fs.mkdirSync(cacheRoot, { recursive: true })
  writeRecordFile(recordFileIn(cacheRoot), overlays)
  return recordFileIn(cacheRoot)
}

const readRecordFile = (file) =>
  JSON.parse(fs.readFileSync(file, 'utf8')).overlays

const readRuntimeOverlays = (env = process.env) => {
  const file = env[RECORD_ENV]
  if (!file || !fs.existsSync(file)) {
    return []
  }
  return readRecordFile(file)
}

/**
 * Rewrites the entry of one overlay in the record under `cacheRoot` with
 * what `update` returns for the entry as it stands.
 */
const updateRuntimeOverlay = (cacheRoot, overlayId, update) => {
  const file = recordFileIn(cacheRoot)
  writeRecordFile(
    file,
    readRecordFile(file).map((overlay) =>
      overlay.id === overlayId ? update(overlay) : overlay
    )
  )
}

const runningOverlays = (env = process.env) =>
  readRuntimeOverlays(env).filter((overlay) => !overlay.error)

module.exports = {
  RECORD_ENV,
  recordFileIn,
  writeRuntimeRecord,
  updateRuntimeOverlay,
  readRuntimeOverlays,
  runningOverlays
}
