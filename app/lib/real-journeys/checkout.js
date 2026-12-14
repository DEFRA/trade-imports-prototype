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

const bareRepoOf = (cacheRoot, overlay) =>
  path.join(cacheRoot, 'git', `${overlay.frontend}.git`)

const subjectOfOverlay = (overlay) =>
  `overlay ${overlay.id} (${overlay.frontend} at ${overlay.pin})`

const fetchPin = ({ bareRepo, cloneUrl, commit }) => {
  fs.mkdirSync(bareRepo, { recursive: true })
  git(['init', '--quiet', '--bare'], { cwd: bareRepo })
  git(['fetch', '--quiet', '--depth', '1', cloneUrl, commit], {
    cwd: bareRepo
  })
  return bareRepo
}

const extractPin = ({ bareRepo, pin, checkoutDir, pathInPin }) => {
  const scratch = fs.mkdtempSync(path.join(os.tmpdir(), 'pin-archive-'))
  try {
    const archive = path.join(scratch, 'pin.tar')
    const tree = pathInPin ? `${pin}:${pathInPin}` : pin
    git(['archive', '--format=tar', '--output', archive, tree], {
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

const failedAt = (step, subject, error) =>
  new Error(`Preparing ${subject} failed at ${step}: ${error.message}`, {
    cause: error
  })

const atStep = async (step, subject, action) => {
  try {
    return await action()
  } catch (error) {
    const failure = failedAt(step, subject, error)
    console.warn(failure.message, error)
    throw failure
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
  const subject = subjectOfOverlay(overlay)

  if (!fs.existsSync(marker)) {
    fs.rmSync(checkoutDir, { recursive: true, force: true })
    const bareRepo = await atStep('fetch', subject, () =>
      fetchPin({
        bareRepo: bareRepoOf(cacheRoot, overlay),
        cloneUrl,
        commit: overlay.pin
      })
    )
    await atStep('extract', subject, () =>
      extractPin({ bareRepo, pin: overlay.pin, checkoutDir })
    )
  }
  const runtime = await atStep('node runtime', subject, () =>
    resolveNodeRuntime({
      cacheDir: cacheRoot,
      nvmrcText: fs.readFileSync(path.join(checkoutDir, '.nvmrc'), 'utf8'),
      distUrl
    })
  )
  if (!fs.existsSync(marker)) {
    const run = (step, command, args) =>
      atStep(step, subject, () =>
        runWithRuntime({ runtime, checkoutDir, command, args })
      )
    await run('npm ci', 'npm', ['ci', '--include=dev'])
    await run('build:frontend', 'npm', ['run', 'build:frontend'])
    await atStep('navigation', subject, () =>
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

module.exports = {
  prepareOverlay,
  fetchPin,
  extractPin,
  atStep,
  bareRepoOf,
  CACHE_ROOT,
  READY_MARKER,
  checkoutDirOf
}
