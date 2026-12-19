const { devices } = require('@playwright/test')
const {
  productionGlobalSetup,
  productionWebServerEnv
} = require('./tests/production-server')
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

const webServerFor = ({ port }) => ({
  command: 'npm start',
  url: `http://localhost:${port}/manage-prototype/password`,
  env: productionWebServerEnv(port),
  reuseExistingServer: false,
  timeout: LONG_RUN_TIMEOUT_MS
})

const chromiumProject = {
  name: 'chromium',
  use: { ...devices['Desktop Chrome'] }
}

module.exports = {
  chromiumProject,
  keepAwakeForRun,
  LONG_RUN_TIMEOUT_MS,
  productionGlobalSetup,
  walkthroughResultsDir,
  webServerFor
}
