const { spawn } = require('child_process')
const net = require('net')
const path = require('path')
const { prepareOverlay, CACHE_ROOT } = require('./checkout')
const { frontendEnvironment } = require('./frontend-environment')
const { listOverlays, OVERLAYS_DIR } = require('./manifest')
const { isAnswering } = require('./port-probe')
const { RECORD_ENV, writeRuntimeRecord } = require('./runtime-record')
const { setBaseOf } = require('./set-base')

const FRONTEND_START_TIMEOUT_MS = 60000
const POLL_INTERVAL_MS = 200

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

const startOverlay = async ({
  overlay,
  registry,
  cacheRoot,
  distUrl,
  overlaysDir
}) => {
  if (overlay.error) {
    return { record: failureRecordOf(overlay) }
  }
  try {
    const prepared = await prepareOverlay({
      overlay,
      registry,
      cacheRoot,
      distUrl
    })
    const port = await pickFreePort()
    const child = startFrontend({ overlay, prepared, port })
    await waitUntilAnswering(port)
    return {
      record: recordOf({ overlay, prepared, port, overlaysDir }),
      child
    }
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
  distUrl
}) => {
  if (kitOnly) {
    return runKit({ kit, env: {} })
  }
  const started = await startOverlaysInOrder({
    registry,
    overlaysDir,
    cacheRoot,
    distUrl
  })
  const recordFile = writeRuntimeRecord(
    cacheRoot,
    started.map(({ record }) => record)
  )
  try {
    return await runKit({ kit, env: { [RECORD_ENV]: recordFile } })
  } finally {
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
