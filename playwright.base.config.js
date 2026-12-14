const { defineConfig } = require('@playwright/test')
const {
  BASE_OVERLAYS_DIR,
  chromiumProject,
  prepareBaseOverlays,
  productionGlobalSetup,
  webServerFor
} = require('./playwright.shared')

prepareBaseOverlays()

const PORT = process.env.PORT || '3057'

module.exports = defineConfig({
  testDir: './tests/base',
  globalSetup: productionGlobalSetup,
  timeout: 5 * 60 * 1000,
  forbidOnly: !!process.env.CI,
  workers: 1,
  reporter: [['list']],
  use: { baseURL: `http://localhost:${PORT}` },
  projects: [chromiumProject],
  webServer: webServerFor({ port: PORT, overlaysDir: BASE_OVERLAYS_DIR })
})
