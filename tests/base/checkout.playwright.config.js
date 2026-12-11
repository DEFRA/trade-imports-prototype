module.exports = {
  testDir: process.env.CHECKOUT_TEST_DIR,
  testMatch: '**/*.fit.spec.js',
  workers: 1,
  timeout: 240000,
  expect: { timeout: 15000 },
  reporter: [['list']],
  use: {
    baseURL: process.env.LIGHT_TOOL_URL,
    storageState: process.env.LIGHT_TOOL_STORAGE_STATE,
    actionTimeout: 15000,
    navigationTimeout: 30000
  },
  projects: [{ name: 'chromium', use: { browserName: 'chromium' } }]
}
