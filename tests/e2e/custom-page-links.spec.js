const { test, expect } = require('@playwright/test')
const { loadJourney } = require('../../app/lib/journey-engine')
const { addressToOpen } = require('./helpers/journey')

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

function addressMatches(listedAddress, address) {
  const listedSegments = listedAddress.split('/')
  const segments = address.split('/')
  return (
    listedSegments.length === segments.length &&
    listedSegments.every(
      (segment, index) => segment.startsWith(':') || segment === segments[index]
    )
  )
}

const CONVERTED_JOURNEYS = [
  'sign-in-to-dashboard',
  'cross-journey-dashboard',
  'heroku-pages',
  'heroku-intro',
  'heroku-first-notification',
  'import-notification',
  'live-animals-research-round-2'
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

        const hrefs = await page
          .locator('main a[href]')
          .evaluateAll((anchors) =>
            anchors.map((anchor) => anchor.getAttribute('href'))
          )
        const linkedPages = hrefs
          .filter((href) => href.startsWith(`${journey.basePath}/`))
          .map(
            (href) => href.slice(journey.basePath.length + 1).split(/[?#/]/)[0]
          )
          .filter((id) => id !== item.id && journey.byId.has(id))
        const listed = item.links.map((link) => link.goto)

        expect(
          [...new Set(linkedPages)].filter((id) => !listed.includes(id))
        ).toEqual([])
      })

      test(`${item.id} lists each lifted address its template links to`, async ({
        page
      }) => {
        await page.goto(addressToOpen(item))

        const hrefs = await page
          .locator('main a[href^="/"]')
          .evaluateAll((anchors) =>
            anchors.map((anchor) => anchor.getAttribute('href'))
          )
        const liftedAddresses = hrefs
          .filter((href) => !href.startsWith(`${journey.basePath}/`))
          .map((href) => href.split(/[?#]/)[0])
        const listed = item.links.map((link) => link.goto)

        expect(
          [...new Set(liftedAddresses)].filter(
            (address) => !listed.some((goto) => addressMatches(goto, address))
          )
        ).toEqual([])
      })
    }
  })
}
