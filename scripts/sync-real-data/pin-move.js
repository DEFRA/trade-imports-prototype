const {
  runOverlayCommand
} = require('../../app/lib/real-journeys/overlay-command')
const { frontendKeyOfSet } = require('../../app/lib/real-journeys/registry')
const { DATA_ROOT, readRecord, syncOneSet } = require('./sync')

const dataStaysAt = (outRoot, frontendKey, setId) =>
  readRecord(outRoot, frontendKey)?.sets[setId]?.commit ?? 'no commit yet'

const movePin = async ({
  registry,
  setId,
  overlaysDir,
  outRoot = DATA_ROOT,
  cacheRoot,
  distUrl,
  print = console.log,
  printError = console.error
}) => {
  let moved
  try {
    moved = runOverlayCommand({ registry, setId, overlaysDir, print })
  } catch (error) {
    printError(`Could not write the overlay for ${setId}`, error)
    return 1
  }
  if (!moved.changed) {
    return 0
  }
  const frontendKey = frontendKeyOfSet(registry, setId)
  const outcome = await syncOneSet({
    registry,
    frontendKey,
    setId,
    choice: moved,
    outRoot,
    cacheRoot,
    distUrl,
    print
  })
  if (!outcome.synced) {
    printError(
      `Could not sync ${setId} at the new pin ${moved.pin}`,
      outcome.failure
    )
    print(
      `${setId}: pinned ${moved.pin}, but its synced data stays at ${dataStaysAt(outRoot, frontendKey, setId)}. Run npm run data:sync to refresh it.`
    )
  }
  return 0
}

module.exports = { movePin }
