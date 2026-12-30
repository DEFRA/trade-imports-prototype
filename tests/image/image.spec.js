const { test, expect, request } = require('@playwright/test')
const commonNames = require('../../app/assets/converted-heroku/common-names-live.json')
const { speciesMatchOf } = require('../../app/lib/converted-heroku/commodities')
const { copyOf } = require('../e2e/helpers/journey')
const {
  reachWhatAreYouImportingFromStart
} = require('../e2e/helpers/notification-pages')
const {
  POSTCODE_WITH_ADDRESSES,
  ADDRESSES_AT_POSTCODE
} = require('../e2e/helpers/postcode-lookup')

const JOURNEY_ID = 'apply-juggling-licence'
const { journey, expectHeading } = copyOf(JOURNEY_ID)
const startPath = `${journey.basePath}/${journey.start}`

const enterPassword = async (page) => {
  await page.goto('/manage-prototype/password')
  await page.getByLabel('Password').fill(process.env.PROTOTYPE_TEST_PASSWORD)
  await page.getByRole('button', { name: 'Continue' }).click()
}

test('opens the first page of a content journey with the password', async ({
  page
}) => {
  await enterPassword(page)

  await page.goto(startPath)

  await expectHeading(page, journey.start)
})

test('says there are no walkthroughs when the image was built with none', async ({
  page
}) => {
  await enterPassword(page)

  await page.goto('/walkthroughs')

  await expect(
    page.getByRole('heading', { name: 'No walkthroughs yet' })
  ).toBeVisible()
})

test('asks a request with no password for the password', async ({
  baseURL
}) => {
  const anonymous = await request.newContext({ baseURL })

  for (const path of [startPath, '/walkthroughs']) {
    const response = await anonymous.get(path, { maxRedirects: 0 })
    expect(response.status(), path).toBe(302)
    expect(response.headers().location, path).toMatch(
      /^\/manage-prototype\/password/
    )
  }
})

test.describe('converted Heroku journeys', () => {
  const firstNotification = copyOf('heroku-first-notification')

  test('the postcode lookup lists the committed addresses at a postcode', async ({
    page
  }) => {
    await enterPassword(page)

    await page.goto(
      `/heroku-pages/postcode-lookup?postcode=${POSTCODE_WITH_ADDRESSES}`
    )

    for (const address of ADDRESSES_AT_POSTCODE) {
      await expect(
        page.getByText(`${address}, ${POSTCODE_WITH_ADDRESSES}`)
      ).toBeVisible()
    }
  })

  test('the commodity search offers a species when its everyday name is searched', async ({
    page
  }) => {
    const speciesId = 'abalone-haliotis-iris'
    const [everydayName] = commonNames.names[speciesId]
    const speciesLabel = speciesMatchOf(speciesId).species.label
    await enterPassword(page)
    await reachWhatAreYouImportingFromStart(page, firstNotification)

    await page.locator('#commodity-search').pressSequentially(everydayName)

    await expect(
      page
        .locator('#commodity-search-results li')
        .filter({ hasText: speciesLabel })
        .first()
    ).toBeVisible()
  })

  test('the header shows the service name the journey sets', async ({
    page
  }) => {
    await enterPassword(page)

    await page.goto(`${firstNotification.base}/what-are-you-importing`)

    await expect(
      page.getByRole('link', { name: firstNotification.journey.serviceName })
    ).toBeVisible()
  })
})
