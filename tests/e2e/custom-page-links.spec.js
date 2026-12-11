const { test, expect } = require('@playwright/test')

const journeyId = 'trade-imports-example'

test.describe('links a custom page lists', () => {
  test('the flow diagram draws an arrow for each page the template links to', async ({
    page
  }) => {
    await page.goto(`/tools/journeys/${journeyId}`)

    const labels = page.locator('[id^="flow-diagram"] .flow-edge-label')
    await expect(
      labels.filter({ hasText: 'Describe the consignment' })
    ).toHaveCount(1)
    await expect(labels.filter({ hasText: 'Finish' })).toHaveCount(1)
  })

  test('the page links to each page it lists', async ({ page }) => {
    await page.goto(`/${journeyId}/hub`)

    await page.getByRole('link', { name: 'Finish' }).click()

    await expect(page).toHaveURL(`/${journeyId}/done`)
  })
})
