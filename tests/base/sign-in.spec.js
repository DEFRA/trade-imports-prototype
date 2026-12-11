const { test, expect } = require('@playwright/test')
const { overlaySetIds, overlayOf, signInToOverlay } = require('./support')

test.describe('stub sign-in on each real journey', () => {
  for (const setId of overlaySetIds()) {
    test(`lands on the real ${setId} dashboard`, async ({ page }) => {
      const overlay = overlayOf(setId)

      await signInToOverlay(page, overlay)

      await expect(page).toHaveURL(new RegExp(`${overlay.setBase}(/|$)`))
    })
  }
})
