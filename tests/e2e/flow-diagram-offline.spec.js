const { test, expect } = require('@playwright/test')
const { getJourneys } = require('../../app/config/shared/journeys')
const { LAYOUT_LIBRARY_PATH } = require('../../app/routes/vendor')

test.describe('flow diagram', () => {
  for (const journey of getJourneys().filter(
    (item) => item.source === 'content' && !item.error
  )) {
    test(`${journey.id} draws with every off-origin request blocked`, async ({
      page,
      baseURL
    }) => {
      const blocked = []
      await page.route(
        (url) => url.origin !== new URL(baseURL).origin,
        (route) => {
          blocked.push(route.request().url())
          return route.abort()
        }
      )
      const layoutLibrary = page.waitForResponse(
        (response) => new URL(response.url()).pathname === LAYOUT_LIBRARY_PATH
      )

      await page.goto(`/tools/journeys/${journey.id}`)
      await page.getByRole('tab', { name: /flow/i }).click()

      expect((await layoutLibrary).status()).toBe(200)
      await expect(
        page.locator('[id^="flow-diagram"] svg.flow-svg').first()
      ).toBeVisible()
      expect(blocked).toEqual([])
    })
  }
})
