const fs = require('fs')
const path = require('path')
const { setOf } = require('./registry')

const OVERLAYS_DIR = path.join(__dirname, '..', '..', '..', 'overlays')
const MANIFEST_FILE = 'overlay.json'
const FULL_SHA = /^[0-9a-f]{40}$/

const refusal = (folder, set, pin, reason) => ({
  id: folder,
  folder,
  set,
  pin,
  error: `Overlay ${folder} (set ${set}, pin ${pin}) refused: ${reason}`
})

const readManifestFile = (overlaysDir, folder) => {
  const file = path.join(overlaysDir, folder, MANIFEST_FILE)
  try {
    return { manifest: JSON.parse(fs.readFileSync(file, 'utf8')) }
  } catch (error) {
    console.warn(`Overlay ${folder}: could not read ${file}`, error)
    return { error }
  }
}

const readOverlay = (registry, overlaysDir, folder) => {
  const { manifest, error } = readManifestFile(overlaysDir, folder)
  if (error) {
    return refusal(folder, undefined, undefined, error.message)
  }
  const { frontend, set, pin, node, homepage } = manifest
  if (!FULL_SHA.test(String(pin))) {
    return refusal(
      folder,
      set,
      pin,
      'the pin must be a full 40-character commit, not a branch name, latest or a short commit'
    )
  }
  if (node !== undefined && !/^\d+\.\d+\.\d+$/.test(String(node))) {
    return refusal(
      folder,
      set,
      pin,
      `node must name a full Node version such as 26.15.1, not ${node}`
    )
  }
  if (!setOf(registry, frontend, set)) {
    return refusal(
      folder,
      set,
      pin,
      `${frontend} has no set ${set} in the real frontends registry`
    )
  }
  return { id: folder, folder, frontend, set, pin, node, homepage }
}

const folderNames = (overlaysDir) =>
  fs.existsSync(overlaysDir)
    ? fs
        .readdirSync(overlaysDir, { withFileTypes: true })
        .filter((entry) => entry.isDirectory())
        .map((entry) => entry.name)
        .sort()
    : []

const refuseSecondOverlayOfSet = (overlay, firstFolderOfSet) =>
  refusal(
    overlay.folder,
    overlay.set,
    overlay.pin,
    `${firstFolderOfSet} already holds set ${overlay.set}, and a set holds one overlay`
  )

const listOverlays = (registry, overlaysDir = OVERLAYS_DIR) => {
  const firstFolderOfSet = new Map()
  return folderNames(overlaysDir).map((folder) => {
    const overlay = readOverlay(registry, overlaysDir, folder)
    if (overlay.error) {
      console.warn(overlay.error)
      return overlay
    }
    const first = firstFolderOfSet.get(overlay.set)
    if (first) {
      const refused = refuseSecondOverlayOfSet(overlay, first)
      console.warn(refused.error)
      return refused
    }
    firstFolderOfSet.set(overlay.set, overlay.folder)
    return overlay
  })
}

module.exports = {
  OVERLAYS_DIR,
  MANIFEST_FILE,
  FULL_SHA,
  folderNames,
  listOverlays
}
