const { defineConfig, devices } = require('@playwright/test')
const { testPassword } = require('./tests/production.test-password')

const PORT = process.env.PORT || '3056'
const BASE_URL = `http://localhost:${PORT}`

module.exports = defineConfig({
  testDir: './tests/production',
  globalSetup: require.resolve('./tests/production.global-setup'),
  timeout: 30 * 1000,
  forbidOnly: !!process.env.CI,
  workers: 1,
  reporter: [['list']],
  use: { baseURL: BASE_URL },
  projects: [{ name: 'chromium', use: { ...devices['Desktop Chrome'] } }],
  webServer: {
    command: 'npm start',
    url: `${BASE_URL}/manage-prototype/password`,
    env: {
      PORT,
      NODE_ENV: 'production',
      USE_HTTPS: 'false',
      PASSWORD: testPassword
    },
    reuseExistingServer: false,
    timeout: 120 * 1000
  }
})
