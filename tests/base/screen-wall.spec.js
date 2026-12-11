const { test, expect } = require('@playwright/test')
const { overlaySetIds, overlayOf, givePassword } = require('./support')

test.describe('the screen wall and flow diagram of each real journey', () => {
  for (const setId of overlaySetIds()) {
    test(`lists one card per ${setId} page in flow order with a take action, and one diagram node per page`, async ({
      page
    }) => {
      const overlay = overlayOf(setId)
      await givePassword(page)
      const inventory = await (
        await page.request.get(
          `/tools/real-journeys/${overlay.id}/inventory.json`
        )
      ).json()

      await page.goto(`/tools/real-journeys/${overlay.id}`)

      const cards = page.locator('#screens > li')
      await expect(cards).toHaveCount(inventory.length)
      for (const [index, row] of inventory.entries()) {
        const card = cards.nth(index)
        await expect(card.locator('code')).toHaveText(row.slug)
        const request = await card
          .getByRole('button', { name: /Take this page/ })
          .getAttribute('data-take-request')
        expect(request).toContain(overlay.id)
        expect(request).toContain(row.id)
        expect(request).toContain(overlay.pin)
      }
      await expect(page.locator('#flow-diagram .flow-node')).toHaveCount(
        inventory.length
      )
    })

    test(`fills the ${setId} diagram nodes with the flow diagram colours`, async ({
      page
    }) => {
      const overlay = overlayOf(setId)
      await givePassword(page)

      await page.goto(`/tools/real-journeys/${overlay.id}`)

      const mainNode = page.locator('#flow-diagram .flow-node--main').first()
      await expect(mainNode).toBeVisible()
      expect(
        await mainNode.evaluate((node) => getComputedStyle(node).fill)
      ).not.toBe('rgb(0, 0, 0)')
    })

    test(`shows the take request for ${setId} to copy by hand when the browser refuses the clipboard`, async ({
      page
    }) => {
      const overlay = overlayOf(setId)
      await givePassword(page)
      await page.goto(`/tools/real-journeys/${overlay.id}`)
      const take = page.getByRole('button', { name: /Take this page/ }).first()
      const request = await take.getAttribute('data-take-request')

      await take.click()

      const status = page.locator('[data-take-status]')
      await expect(status).toBeVisible()
      await expect(status).toContainText('could not be copied')
      await expect(status.locator('code')).toHaveText(request)
    })
  }
})
