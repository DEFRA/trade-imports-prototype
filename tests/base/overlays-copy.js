const fs = require('fs')
const path = require('path')
const {
  OVERLAYS_DIR,
  MANIFEST_FILE,
  FULL_SHA,
  folderNames
} = require('../../app/lib/real-journeys/manifest')

const BASE_OVERLAYS_DIR = path.join(
  __dirname,
  '..',
  '..',
  '.tmp',
  'base-overlays'
)

const VIEW_MODEL_PINS_FILE = path.join(__dirname, 'view-model-pins.json')

const writeViewModelPins = () => {
  const pins = JSON.parse(fs.readFileSync(VIEW_MODEL_PINS_FILE, 'utf8'))
  for (const [folder, pin] of Object.entries(pins)) {
    if (!FULL_SHA.test(pin)) {
      throw new Error(`${VIEW_MODEL_PINS_FILE}: ${folder} is pinned to ${pin}`)
    }
    const file = path.join(BASE_OVERLAYS_DIR, folder, MANIFEST_FILE)
    const manifest = JSON.parse(fs.readFileSync(file, 'utf8'))
    fs.writeFileSync(file, `${JSON.stringify({ ...manifest, pin }, null, 2)}\n`)
  }
}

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

module.exports = {
  BASE_OVERLAYS_DIR,
  copyOverlayManifests,
  writeViewModelPins
}
