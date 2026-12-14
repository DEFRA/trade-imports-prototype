const { execFileSync } = require('child_process')
const crypto = require('crypto')

const IMAGE = 'trade-imports-prototype-image-test'
const START_TIMEOUT_MS = 5 * 60 * 1000
const POLL_INTERVAL_MS = 1000

const docker = (args) =>
  execFileSync('docker', args, {
    encoding: 'utf8',
    stdio: ['ignore', 'pipe', 'inherit']
  }).trim()

const answersPasswordPage = async (port) => {
  try {
    const response = await fetch(
      `http://localhost:${port}/manage-prototype/password`
    )
    return response.ok
  } catch {
    return false
  }
}

const waitForPasswordPage = async (port) => {
  const deadline = Date.now() + START_TIMEOUT_MS
  while (Date.now() < deadline) {
    if (await answersPasswordPage(port)) {
      return
    }
    await new Promise((resolve) => setTimeout(resolve, POLL_INTERVAL_MS))
  }
  throw new Error(`The image did not answer on port ${port} in time`)
}

module.exports = async function globalSetup() {
  const port = process.env.PORT || '3058'
  const container = `${IMAGE}-${crypto.randomBytes(4).toString('hex')}`
  const password = crypto.randomBytes(12).toString('hex')
  const removeContainer = () => docker(['rm', '--force', container])

  docker(['build', '--build-arg', 'WALKTHROUGHS=none', '--tag', IMAGE, '.'])
  docker([
    'run',
    '--detach',
    '--name',
    container,
    '--publish',
    `127.0.0.1:${port}:3000`,
    '--env',
    `PASSWORD=${password}`,
    IMAGE
  ])
  try {
    await waitForPasswordPage(port)
  } catch (error) {
    removeContainer()
    throw error
  }
  process.env.PROTOTYPE_TEST_PASSWORD = password
  process.env.IMAGE_CONTAINER = container

  return removeContainer
}
