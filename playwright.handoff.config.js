const { baseOverlayConfig } = require('./playwright.shared')

module.exports = baseOverlayConfig({
  testDir: './tests/handoff',
  defaultPort: '3059',
  timeout: 60 * 60 * 1000
})
