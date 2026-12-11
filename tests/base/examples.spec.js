const { test, expect } = require('@playwright/test')
const {
  seedableSetIds,
  overlayOf,
  seedShapeCount,
  signInToOverlay
} = require('./support')

const notificationRows = (page) => page.locator('main a[href$="/delete"]')

test.describe("examples seeded into a participant's own browser session", () => {
  for (const setId of seedableSetIds()) {
    test(`lists the ${setId} examples for the participant who added them and for nobody else`, async ({
      page,
      browser
    }) => {
      const overlay = overlayOf(setId)
      await signInToOverlay(page, overlay)

      await page.goto(`/tools/real-journeys/${overlay.id}`)
      await page.getByRole('button', { name: /Add examples/ }).click()

      await expect(page).toHaveURL(new RegExp(`${overlay.setBase}(/|$)`))
      await expect(notificationRows(page)).toHaveCount(seedShapeCount(overlay))
      const otherContext = await browser.newContext()
      const participantB = await otherContext.newPage()
      await signInToOverlay(participantB, overlay)
      await expect(notificationRows(participantB)).toHaveCount(0)
      await otherContext.close()
    })
  }
})
