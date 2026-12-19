const { execFileSync } = require('child_process')
const fs = require('fs')
const os = require('os')
const path = require('path')

const CACHE_ROOT = path.join(__dirname, '..', '..', '..', '.real-frontends')
const READY_MARKER = '.ready'

const git = (args, options = {}) =>
  execFileSync('git', args, {
    encoding: 'utf8',
    stdio: ['ignore', 'pipe', 'pipe'],
    ...options
  }).trim()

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

module.exports = {
  fetchPin,
  extractPin,
  atStep,
  CACHE_ROOT,
  READY_MARKER
}
