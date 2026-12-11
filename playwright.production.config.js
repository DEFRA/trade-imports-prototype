const { defineConfig, devices } = require('@playwright/test')
const {
  productionGlobalSetup,
  productionWebServerEnv
} = require('./tests/production-server')

const PORT = process.env.PORT || '3056'
const BASE_URL = `http://localhost:${PORT}`

module.exports = defineConfig({
  testDir: './tests/production',
  globalSetup: productionGlobalSetup,
  timeout: 30 * 1000,
  forbidOnly: !!process.env.CI,
  workers: 1,
  reporter: [['list']],
  use: { baseURL: BASE_URL },
  projects: [{ name: 'chromium', use: { ...devices['Desktop Chrome'] } }],
  webServer: {
    command: 'npm run start:kit-only',
    url: `${BASE_URL}/manage-prototype/password`,
    env: productionWebServerEnv(PORT),
    reuseExistingServer: false,
    timeout: 120 * 1000
  }
})
