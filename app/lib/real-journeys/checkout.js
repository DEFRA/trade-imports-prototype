const { execFileSync } = require('child_process')
const fs = require('fs')
const os = require('os')
const path = require('path')
const { git } = require('./git-remote')
const { readNavigation } = require('./inventory')
const { resolveNodeRuntime } = require('./node-runtime')
const { frontendOf, setOf } = require('./registry')

const CACHE_ROOT = path.join(__dirname, '..', '..', '..', '.real-frontends')
const READY_MARKER = '.ready'

const checkoutDirOf = (cacheRoot, overlay) =>
  path.join(cacheRoot, 'checkouts', `${overlay.frontend}-${overlay.pin}`)

const inventoryFileOf = (checkoutDir) =>
  path.join(checkoutDir, '..', `${path.basename(checkoutDir)}.inventory.json`)

const fetchPin = ({ cacheRoot, overlay, cloneUrl }) => {
  const bareRepo = path.join(cacheRoot, 'git', `${overlay.frontend}.git`)
  fs.mkdirSync(bareRepo, { recursive: true })
  git(['init', '--quiet', '--bare'], { cwd: bareRepo })
  git(['fetch', '--quiet', '--depth', '1', cloneUrl, overlay.pin], {
    cwd: bareRepo
  })
  return bareRepo
}

const extractPin = ({ bareRepo, pin, checkoutDir }) => {
  const scratch = fs.mkdtempSync(path.join(os.tmpdir(), 'pin-archive-'))
  try {
    const archive = path.join(scratch, 'pin.tar')
    git(['archive', '--format=tar', '--output', archive, pin], {
      cwd: bareRepo
    })
    fs.mkdirSync(checkoutDir, { recursive: true })
    execFileSync('tar', ['-xf', archive, '-C', checkoutDir])
  } finally {
    fs.rmSync(scratch, { recursive: true, force: true })
  }
}

const runWithRuntime = ({ runtime, checkoutDir, command, args }) =>
  execFileSync(command, args, {
    cwd: checkoutDir,
    stdio: 'pipe',
    env: {
      ...process.env,
      PATH: `${runtime.binDir}${path.delimiter}${process.env.PATH}`
    }
  })

const failedAt = (step, overlay, error) =>
  new Error(
    `Preparing overlay ${overlay.id} (${overlay.frontend} at ${overlay.pin}) failed at ${step}: ${error.message}`,
    { cause: error }
  )

const atStep = (step, overlay, action) => {
  try {
    return action()
  } catch (error) {
    console.warn(
      `Overlay ${overlay.id} (${overlay.frontend} at ${overlay.pin}) failed at ${step}`,
      error
    )
    throw failedAt(step, overlay, error)
  }
}

const prepareOverlay = async ({
  overlay,
  registry,
  cacheRoot = CACHE_ROOT,
  distUrl
}) => {
  const { cloneUrl } = frontendOf(registry, overlay.frontend)
  const set = setOf(registry, overlay.frontend, overlay.set)
  const checkoutDir = checkoutDirOf(cacheRoot, overlay)
  const marker = path.join(checkoutDir, READY_MARKER)
  const inventoryFile = inventoryFileOf(checkoutDir)

  if (!fs.existsSync(marker)) {
    fs.rmSync(checkoutDir, { recursive: true, force: true })
    const bareRepo = atStep('fetch', overlay, () =>
      fetchPin({ cacheRoot, overlay, cloneUrl })
    )
    atStep('extract', overlay, () =>
      extractPin({ bareRepo, pin: overlay.pin, checkoutDir })
    )
  }
  const runtime = await resolveRuntimeFor({
    overlay,
    checkoutDir,
    cacheRoot,
    distUrl
  })
  if (!fs.existsSync(marker)) {
    const run = (step, command, args) =>
      atStep(step, overlay, () =>
        runWithRuntime({ runtime, checkoutDir, command, args })
      )
    run('npm ci', 'npm', ['ci', '--include=dev'])
    run('build:frontend', 'npm', ['run', 'build:frontend'])
    atStep('navigation', overlay, () =>
      readNavigation({
        nodeBin: path.join(runtime.binDir, 'node'),
        flowFile: path.join(checkoutDir, set.flow),
        outFile: inventoryFile
      })
    )
    fs.writeFileSync(marker, `${overlay.pin}\n`)
  }
  return { checkoutDir, runtime, inventoryFile, set }
}

const resolveRuntimeFor = async ({
  overlay,
  checkoutDir,
  cacheRoot,
  distUrl
}) => {
  try {
    return await resolveNodeRuntime({
      cacheDir: cacheRoot,
      nvmrcText:
        overlay.node ??
        fs.readFileSync(path.join(checkoutDir, '.nvmrc'), 'utf8'),
      distUrl
    })
  } catch (error) {
    console.warn(
      `Overlay ${overlay.id} (${overlay.frontend} at ${overlay.pin}) failed at node runtime`,
      error
    )
    throw failedAt('node runtime', overlay, error)
  }
}

module.exports = { prepareOverlay, CACHE_ROOT, checkoutDirOf }
