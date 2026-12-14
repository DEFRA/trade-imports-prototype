const fs = require('fs')
const path = require('path')
const {
  OVERLAYS_DIR,
  MANIFEST_FILE,
  folderNames
} = require('../../app/lib/real-journeys/manifest')

const BASE_OVERLAYS_DIR = path.join(
  __dirname,
  '..',
  '..',
  '.tmp',
  'base-overlays'
)

const copyOverlayManifests = () => {
  fs.rmSync(BASE_OVERLAYS_DIR, { recursive: true, force: true })
  for (const folder of folderNames(OVERLAYS_DIR)) {
    fs.mkdirSync(path.join(BASE_OVERLAYS_DIR, folder), { recursive: true })
    fs.copyFileSync(
      path.join(OVERLAYS_DIR, folder, MANIFEST_FILE),
      path.join(BASE_OVERLAYS_DIR, folder, MANIFEST_FILE)
    )
  }
}

module.exports = { BASE_OVERLAYS_DIR, copyOverlayManifests }
