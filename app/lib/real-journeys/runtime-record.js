const fs = require('fs')
const path = require('path')

const RECORD_FILE_NAME = 'runtime.json'
const RECORD_ENV = 'REAL_JOURNEYS_RECORD'

const recordFileIn = (cacheRoot) => path.join(cacheRoot, RECORD_FILE_NAME)

const writeRuntimeRecord = (cacheRoot, overlays) => {
  fs.mkdirSync(cacheRoot, { recursive: true })
  fs.writeFileSync(
    recordFileIn(cacheRoot),
    `${JSON.stringify({ overlays }, null, 2)}\n`
  )
  return recordFileIn(cacheRoot)
}

const readRuntimeOverlays = (env = process.env) => {
  const file = env[RECORD_ENV]
  if (!file || !fs.existsSync(file)) {
    return []
  }
  return JSON.parse(fs.readFileSync(file, 'utf8')).overlays
}

const runningOverlays = (env = process.env) =>
  readRuntimeOverlays(env).filter((overlay) => !overlay.error)

module.exports = {
  RECORD_ENV,
  recordFileIn,
  writeRuntimeRecord,
  readRuntimeOverlays,
  runningOverlays
}
