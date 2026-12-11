const fs = require('fs')
const path = require('path')

/**
 * Lays this process's own Node out in `cacheDir` as the runtime resolver
 * finds a downloaded one. Returns the version it is laid out under.
 */
function placeOwnNodeInCache(cacheDir) {
  const version = process.version.replace(/^v/, '')
  const binDir = path.join(cacheDir, 'node', `v${version}`, 'bin')
  fs.mkdirSync(binDir, { recursive: true })
  fs.symlinkSync(process.execPath, path.join(binDir, 'node'))
  return version
}

module.exports = { placeOwnNodeInCache }
