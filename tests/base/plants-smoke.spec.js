const path = require('path')
const { test, expect } = require('@playwright/test')
const { overlayOf, runCheckoutSpecThroughLightTool } = require('./support')

test('passes the pinned plants journey smoke through the light tool with the password', async ({
  page
}) => {
  test.setTimeout(20 * 60 * 1000)
  const overlay = overlayOf('high-risk-plants')

  const run = await runCheckoutSpecThroughLightTool({
    page,
    overlay,
    specFile: 'fit/journey-smoke.fit.spec.js'
  })

  expect(run.output).toMatch(/\d+ passed/)
  expect(run.output).not.toMatch(/\d+ failed/)
  expect(run.status).toBe(0)
  expect(path.basename(run.browsersPath)).toBe(run.version)
})
