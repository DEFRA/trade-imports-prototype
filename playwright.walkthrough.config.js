const { defineConfig } = require('@playwright/test')
const {
  chromiumProject,
  keepAwakeForRun,
  LONG_RUN_TIMEOUT_MS,
  productionGlobalSetup,
  walkthroughResultsDir,
  webServerFor
} = require('./playwright.shared')

const PORT = process.env.WALKTHROUGH_PORT
const ACTION_TIMEOUT_MS = 15 * 1000
const KIT_ONLY = process.env.WALKTHROUGH_SERVER === 'kit-only'
const OUTPUT_DIR = walkthroughResultsDir()
const REPORT_FILE =
  process.env.WALKTHROUGH_REPORT || '.walkthroughs/report.json'

if (!KIT_ONLY) {
  keepAwakeForRun()
}

module.exports = defineConfig({
  testDir: './tests/walkthroughs',
  testMatch: '*.walkthrough.spec.js',
  outputDir: OUTPUT_DIR,
  globalSetup: productionGlobalSetup,
  timeout: LONG_RUN_TIMEOUT_MS,
  forbidOnly: !!process.env.CI,
  workers: 1,
  reporter: [['list'], ['json', { outputFile: REPORT_FILE }]],
  use: {
    baseURL: `http://localhost:${PORT}`,
    actionTimeout: ACTION_TIMEOUT_MS,
    bypassCSP: true,
    video: 'on',
    trace: 'on',
    viewport: { width: 1280, height: 800 }
  },
  projects: [chromiumProject],
  webServer: webServerFor({ port: PORT, kitOnly: KIT_ONLY })
})
