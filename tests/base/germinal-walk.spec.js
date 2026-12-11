const { test, expect } = require('@playwright/test')
const { overlayOf, runCheckoutSpecThroughLightTool } = require('./support')

test('walks germinal products from sign-in to confirmation with an uploaded document through the light tool', async ({
  page
}) => {
  test.setTimeout(20 * 60 * 1000)
  const overlay = overlayOf('germinal-products')

  const run = await runCheckoutSpecThroughLightTool({
    page,
    overlay,
    specFile: 'confirmation.fit.spec.js',
    titleFilter: 'germinal confirmation with an uploaded document'
  })

  expect(run.output).toMatch(/\d+ passed/)
  expect(run.output).not.toMatch(/\d+ failed/)
  expect(run.status).toBe(0)
})
