const { defineConfig, devices } = require('@playwright/test')

const PORT = process.env.PORT || '3058'

module.exports = defineConfig({
  testDir: './tests/image',
  globalSetup: require.resolve('./tests/image/image.global-setup'),
  timeout: 60 * 1000,
  forbidOnly: !!process.env.CI,
  workers: 1,
  reporter: [['list']],
  use: { baseURL: `http://localhost:${PORT}` },
  projects: [{ name: 'chromium', use: { ...devices['Desktop Chrome'] } }]
})
