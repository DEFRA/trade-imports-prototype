const { test, expect } = require('@playwright/test')
const {
  convertedHerokuJourneys
} = require('../../test-support/converted-heroku-journeys')
const { addressToOpen } = require('./helpers/journey')
const {
  expectListsEveryJourneyPageItLinksTo,
  expectListsEveryOutsideAddressItLinksTo
} = require('./helpers/converted-layout')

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

for (const { journeyId, journey } of convertedHerokuJourneys()) {
  test.describe(`links the ${journeyId} custom pages make`, () => {
    const pages = journey.pages.filter((item) => item.type === 'custom')

    for (const item of pages) {
      test(`${item.id} lists each page of the journey its template links to`, async ({
        page
      }) => {
        await page.goto(addressToOpen(item))

        await expectListsEveryJourneyPageItLinksTo(page, journey, item)
      })

      test(`${item.id} lists each address outside the journey its template links to`, async ({
        page
      }) => {
        await page.goto(addressToOpen(item))

        await expectListsEveryOutsideAddressItLinksTo(page, journey, item)
      })
    }
  })
}
