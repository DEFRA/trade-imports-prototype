const { spawn } = require('child_process')
const net = require('net')
const path = require('path')
const { prepareOverlay, CACHE_ROOT } = require('./checkout')
const { frontendEnvironment } = require('./frontend-environment')
const { listOverlays, readOverlay, OVERLAYS_DIR } = require('./manifest')
const { isAnswering } = require('./port-probe')
const {
  RECORD_ENV,
  updateRuntimeOverlay,
  writeRuntimeRecord
} = require('./runtime-record')
const { setBaseOf } = require('./set-base')

const FRONTEND_START_TIMEOUT_MS = 60000
const POLL_INTERVAL_MS = 200
const PIN_POLL_INTERVAL_MS = 1000

const pickFreePort = () =>
  new Promise((resolve, reject) => {
    const probe = net.createServer()
    probe.once('error', reject)
    probe.listen(0, '127.0.0.1', () => {
      const { port } = probe.address()
      probe.close(() => resolve(port))
    })
  })

const waitUntilAnswering = async (port) => {
  const deadline = Date.now() + FRONTEND_START_TIMEOUT_MS
  while (Date.now() < deadline) {
    if (await isAnswering(port)) {
      return
    }
    await new Promise((resolve) => setTimeout(resolve, POLL_INTERVAL_MS))
  }
  throw new Error(`Nothing answered on port ${port} in time`)
}

const startFrontend = ({ overlay, prepared, port }) => {
  const child = spawn(path.join(prepared.runtime.binDir, 'node'), ['.'], {
    cwd: prepared.checkoutDir,
    env: { ...process.env, ...frontendEnvironment({ overlay, port }) },
    stdio: ['ignore', 'inherit', 'inherit']
  })
  child.once('exit', (code, signal) => {
    console.warn(
      `Real frontend for overlay ${overlay.id} (pinned ${overlay.pin}) exited with ${signal ?? `code ${code}`}`
    )
  })
  return child
}

const recordOf = ({ overlay, prepared, port, overlaysDir }) => ({
  id: overlay.id,
  frontend: overlay.frontend,
  set: overlay.set,
  pin: overlay.pin,
  homepage: overlay.homepage,
  setBase: setBaseOf(overlay.set),
  overlaysDir,
  port,
  checkoutDir: prepared.checkoutDir,
  inventoryFile: prepared.inventoryFile,
  nodeBin: path.join(prepared.runtime.binDir, 'node'),
  seeds: prepared.set.seeds !== false
})

const failureRecordOf = (overlay) => ({
  id: overlay.id,
  frontend: overlay.frontend,
  set: overlay.set,
  pin: overlay.pin,
  homepage: overlay.homepage,
  error: overlay.error
})

const startPreparedFrontend = async ({
  overlay,
  registry,
  cacheRoot,
  distUrl,
  overlaysDir
}) => {
  const prepared = await prepareOverlay({
    overlay,
    registry,
    cacheRoot,
    distUrl
  })
  const port = await pickFreePort()
  const child = startFrontend({ overlay, prepared, port })
  try {
    await waitUntilAnswering(port)
  } catch (error) {
    child.kill('SIGTERM')
    throw error
  }
  return {
    record: recordOf({ overlay, prepared, port, overlaysDir }),
    child
  }
}

const startOverlay = async ({ overlay, ...options }) => {
  if (overlay.error) {
    return { record: failureRecordOf(overlay) }
  }
  try {
    return await startPreparedFrontend({ overlay, ...options })
  } catch (error) {
    console.warn(`Overlay ${overlay.id} did not start`, error)
    return { record: failureRecordOf({ ...overlay, error: error.message }) }
  }
}

const startOverlaysInOrder = async (options) => {
  const started = []
  for (const overlay of listOverlays(options.registry, options.overlaysDir)) {
    started.push(await startOverlay({ ...options, overlay }))
  }
  return started
}

const markMove = (cacheRoot, overlayId, move) =>
  updateRuntimeOverlay(cacheRoot, overlayId, (record) => ({ ...record, move }))

const moveOverlay = async ({ entry, overlay, isStopped, ...options }) => {
  const { cacheRoot } = options
  const { pin: runningPin } = entry.record
  console.log(
    `Overlay ${overlay.id} moving from pin ${runningPin} to ${overlay.pin}`
  )
  markMove(cacheRoot, overlay.id, { to: overlay.pin })
  let moved
  try {
    moved = await startPreparedFrontend({ overlay, ...options })
    if (isStopped()) {
      moved.child.kill('SIGTERM')
      return
    }
    updateRuntimeOverlay(cacheRoot, overlay.id, () => moved.record)
    entry.child.kill('SIGTERM')
    Object.assign(entry, moved)
    console.log(
      `Overlay ${overlay.id} now runs pin ${overlay.pin} on port ${moved.record.port}; the old frontend was stopped`
    )
  } catch (error) {
    moved?.child.kill('SIGTERM')
    console.warn(
      `Overlay ${overlay.id} could not move from pin ${runningPin} to ${overlay.pin}, so it keeps running ${runningPin}`,
      error
    )
    markMove(cacheRoot, overlay.id, {
      to: overlay.pin,
      failure: error.message
    })
  }
}

const watchPins = ({ started, pollMs, ...options }) => {
  const { registry, overlaysDir, cacheRoot } = options
  const triedPins = new Map()
  let stopped = false
  let checking = false
  const isStopped = () => stopped
  const moveIfPinChanged = async (entry) => {
    const { id, pin: runningPin } = entry.record
    const overlay = readOverlay(registry, overlaysDir, id)
    if (overlay.error) {
      return
    }
    if (overlay.pin === runningPin) {
      if (triedPins.delete(id)) {
        markMove(cacheRoot, id, undefined)
      }
      return
    }
    if (triedPins.get(id) !== overlay.pin) {
      triedPins.set(id, overlay.pin)
      await moveOverlay({ entry, overlay, isStopped, ...options })
    }
  }
  const check = async () => {
    if (checking) {
      return
    }
    checking = true
    try {
      for (const entry of started.filter(({ child }) => child)) {
        await moveIfPinChanged(entry)
      }
    } catch (error) {
      console.warn('Checking the overlays for a changed pin failed', error)
    } finally {
      checking = false
    }
  }
  const timer = setInterval(check, pollMs)
  return () => {
    stopped = true
    clearInterval(timer)
  }
}

const runKit = ({ kit, env }) =>
  new Promise((resolve) => {
    const child = spawn(kit.command, kit.args, {
      env: { ...process.env, ...kit.env, ...env },
      stdio: 'inherit'
    })
    const forward = (signal) => () => child.kill(signal)
    process.once('SIGINT', forward('SIGINT'))
    process.once('SIGTERM', forward('SIGTERM'))
    child.once('exit', (code) => resolve(code ?? 1))
  })

const stopFrontends = (started) =>
  started
    .map(({ child }) => child)
    .filter(Boolean)
    .forEach((child) => child.kill('SIGTERM'))

const launch = async ({
  kit,
  kitOnly = false,
  registry,
  overlaysDir = OVERLAYS_DIR,
  cacheRoot = CACHE_ROOT,
  distUrl,
  pinPollMs = PIN_POLL_INTERVAL_MS
}) => {
  if (kitOnly) {
    return runKit({ kit, env: {} })
  }
  const options = { registry, overlaysDir, cacheRoot, distUrl }
  const started = await startOverlaysInOrder(options)
  const recordFile = writeRuntimeRecord(
    cacheRoot,
    started.map(({ record }) => record)
  )
  const stopWatchingPins = watchPins({
    started,
    pollMs: pinPollMs,
    ...options
  })
  try {
    return await runKit({ kit, env: { [RECORD_ENV]: recordFile } })
  } finally {
    stopWatchingPins()
    stopFrontends(started)
  }
}

const prepareOverlays = async ({
  registry,
  overlaysDir = OVERLAYS_DIR,
  cacheRoot = CACHE_ROOT,
  distUrl
}) => {
  const overlays = listOverlays(registry, overlaysDir)
  for (const overlay of overlays.filter(({ error }) => !error)) {
    await prepareOverlay({ overlay, registry, cacheRoot, distUrl })
  }
  return overlays.filter(({ error }) => error)
}

module.exports = { launch, prepareOverlays }
