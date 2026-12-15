const { defineConfig, devices } = require('@playwright/test')
const {
  productionGlobalSetup,
  productionWebServerEnv
} = require('./tests/production-server')
const {
  BASE_OVERLAYS_DIR,
  copyOverlayManifests,
  writeViewModelPins
} = require('./tests/base/overlays-copy')
const { keepMacAwakeWhile } = require('./test-support/keep-awake')

const LONG_RUN_TIMEOUT_MS = 20 * 60 * 1000

const walkthroughResultsDir = () =>
  process.env.WALKTHROUGH_OUTPUT || '.walkthroughs/results'

const isMainProcess = () => !process.env.TEST_WORKER_INDEX

const keepAwakeForRun = () => {
  if (isMainProcess()) {
    keepMacAwakeWhile(process.pid)
  }
}

const prepareBaseOverlays = () => {
  if (isMainProcess()) {
    copyOverlayManifests()
    writeViewModelPins()
  }
  keepAwakeForRun()
}

const serverCommandOf = ({ kitOnly, overlaysDir }) => {
  if (kitOnly) {
    return 'npm run start:kit-only'
  }
  return overlaysDir ? `npm start -- --overlays ${overlaysDir}` : 'npm start'
}

const webServerFor = ({ port, overlaysDir, kitOnly = false }) => ({
  command: serverCommandOf({ kitOnly, overlaysDir }),
  url: `http://localhost:${port}/manage-prototype/password`,
  env: productionWebServerEnv(port),
  reuseExistingServer: false,
  timeout: LONG_RUN_TIMEOUT_MS
})

const chromiumProject = {
  name: 'chromium',
  use: { ...devices['Desktop Chrome'] }
}

const baseOverlayConfig = ({ testDir, defaultPort, timeout }) => {
  prepareBaseOverlays()
  const port = process.env.PORT || defaultPort
  return defineConfig({
    testDir,
    globalSetup: productionGlobalSetup,
    timeout,
    forbidOnly: !!process.env.CI,
    workers: 1,
    reporter: [['list']],
    use: { baseURL: `http://localhost:${port}` },
    projects: [chromiumProject],
    webServer: webServerFor({ port, overlaysDir: BASE_OVERLAYS_DIR })
  })
}

module.exports = {
  baseOverlayConfig,
  BASE_OVERLAYS_DIR,
  chromiumProject,
  keepAwakeForRun,
  LONG_RUN_TIMEOUT_MS,
  prepareBaseOverlays,
  productionGlobalSetup,
  walkthroughResultsDir,
  webServerFor
}
