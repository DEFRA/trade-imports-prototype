const { expect } = require('@playwright/test')

/**
 * Opens `path` and fails unless the header's service name links to a page
 * that answers 200.
 */
async function expectServiceNameOpensAPage(page, path) {
  await page.goto(path)
  const href = await page
    .locator('.govuk-service-navigation__service-name a')
    .getAttribute('href')

  const response = await page.request.get(href)

  expect(response.status(), `the service name link ${href}`).toBe(200)
}

module.exports = { expectServiceNameOpensAPage }
