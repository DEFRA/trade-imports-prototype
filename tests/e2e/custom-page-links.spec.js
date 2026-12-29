const { test, expect } = require('@playwright/test')
const { loadJourney } = require('../../app/lib/journey-engine')
const { addressToOpen } = require('./helpers/journey')
const {
  expectListsEveryJourneyPageItLinksTo,
  expectListsEveryLiftedAddressItLinksTo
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

const CONVERTED_JOURNEYS = [
  'sign-in-to-dashboard',
  'cross-journey-dashboard',
  'heroku-pages',
  'heroku-intro',
  'heroku-first-notification',
  'import-notification',
  'live-animals-research-round-2',
  'germinal-products-research-round-1',
  'first-notification-as-built',
  'live-animals-research-round-1'
]

for (const convertedId of CONVERTED_JOURNEYS) {
  test.describe(`links the ${convertedId} custom pages make`, () => {
    const journey = loadJourney(convertedId)
    const pages = journey.pages.filter((item) => item.type === 'custom')

    for (const item of pages) {
      test(`${item.id} lists each page of the journey its template links to`, async ({
        page
      }) => {
        await page.goto(addressToOpen(item))

        await expectListsEveryJourneyPageItLinksTo(page, journey, item)
      })

      test(`${item.id} lists each lifted address its template links to`, async ({
        page
      }) => {
        await page.goto(addressToOpen(item))

        await expectListsEveryLiftedAddressItLinksTo(page, journey, item)
      })
    }
  })
}
