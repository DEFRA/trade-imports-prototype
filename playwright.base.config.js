const { baseOverlayConfig } = require('./playwright.shared')

module.exports = baseOverlayConfig({
  testDir: './tests/base',
  defaultPort: '3057',
  timeout: 5 * 60 * 1000
})
