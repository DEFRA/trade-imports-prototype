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
const { keepMacAwakeWhile } = require('./tests/base/keep-awake')

if (!process.env.TEST_WORKER_INDEX) {
  copyOverlayManifests()
  writeViewModelPins()
  keepMacAwakeWhile(process.pid)
}

const PORT = process.env.PORT || '3057'
const BASE_URL = `http://localhost:${PORT}`

module.exports = defineConfig({
  testDir: './tests/base',
  globalSetup: productionGlobalSetup,
  timeout: 5 * 60 * 1000,
  forbidOnly: !!process.env.CI,
  workers: 1,
  reporter: [['list']],
  use: { baseURL: BASE_URL },
  projects: [{ name: 'chromium', use: { ...devices['Desktop Chrome'] } }],
  webServer: {
    command: `npm start -- --overlays ${BASE_OVERLAYS_DIR}`,
    url: `${BASE_URL}/manage-prototype/password`,
    env: productionWebServerEnv(PORT),
    reuseExistingServer: false,
    timeout: 20 * 60 * 1000
  }
})
