const { defineConfig, devices } = require('@playwright/test')

const PORT = Number(process.env.PORT || 3054)
const BASE_URL = `http://localhost:${PORT}`

module.exports = defineConfig({
  testDir: './tests/e2e',

  timeout: 30 * 1000,

  fullyParallel: false,

  forbidOnly: !!process.env.CI,

  retries: process.env.CI ? 1 : 0,

  workers: 1,

  reporter: [['html', { open: 'never' }], ['list']],

  use: {
    baseURL: BASE_URL,
    trace: 'on-first-retry',
    screenshot: 'only-on-failure'
  },

  projects: [
    {
      name: 'chromium',
      use: { ...devices['Desktop Chrome'] }
    }
  ],

  webServer: {
    command: 'npm run dev:kit-only',
    url: BASE_URL,
    env: { PORT: String(PORT), USE_BROWSER_SYNC: 'false' },
    reuseExistingServer: !process.env.CI,
    timeout: 120 * 1000
  }
})
