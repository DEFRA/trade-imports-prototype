const fs = require('fs')
const path = require('path')
const { headOf, mainHasFile } = require('./git-remote')
const { MANIFEST_FILE, OVERLAYS_DIR } = require('./manifest')
const { frontendKeyOfSet, frontendOf, setOf } = require('./registry')

const chooseOverlayPin = ({ cloneUrl, set }) => {
  if (set.branch && !mainHasFile(cloneUrl, set.flow)) {
    return {
      pin: headOf(cloneUrl, set.branch),
      source: set.branch,
      reason: `the set is not on main yet, so it pins the head of ${set.branch}`
    }
  }
  return {
    pin: headOf(cloneUrl, 'main'),
    source: 'main',
    reason: 'the set is on main, so it pins the head of main'
  }
}

const writeOverlay = (overlaysDir, setId, manifest) => {
  const folder = path.join(overlaysDir, setId)
  const file = path.join(folder, MANIFEST_FILE)
  const existing = fs.existsSync(file)
    ? JSON.parse(fs.readFileSync(file, 'utf8'))
    : undefined
  const previousPin = existing?.pin
  if (previousPin === manifest.pin) {
    return { previousPin, changed: false }
  }
  fs.mkdirSync(folder, { recursive: true })
  fs.writeFileSync(
    file,
    `${JSON.stringify({ ...existing, ...manifest }, null, 2)}\n`
  )
  return { previousPin, changed: true }
}

const runOverlayCommand = ({
  registry,
  setId,
  overlaysDir = OVERLAYS_DIR,
  print = console.log
}) => {
  const frontendKey = frontendKeyOfSet(registry, setId)
  if (!frontendKey) {
    throw new Error(
      `No real frontend in the registry has a set called ${setId}`
    )
  }
  const { cloneUrl } = frontendOf(registry, frontendKey)
  const choice = chooseOverlayPin({
    cloneUrl,
    set: setOf(registry, frontendKey, setId)
  })
  const { previousPin, changed } = writeOverlay(overlaysDir, setId, {
    frontend: frontendKey,
    set: setId,
    pin: choice.pin
  })
  if (!changed) {
    print(`${setId}: pin unchanged at ${choice.pin} (${choice.source})`)
    return { ...choice, previousPin, changed }
  }
  const replaced = previousPin ? `, replacing ${previousPin}` : ''
  print(
    `${setId}: pinned ${choice.pin} from ${choice.source}${replaced}. ${choice.reason}`
  )
  return { ...choice, previousPin, changed }
}

module.exports = { chooseOverlayPin, writeOverlay, runOverlayCommand }
