const { test, expect, request } = require('@playwright/test')
const commonNames = require('../../app/assets/data/common-names-live.json')
const commodities = require('../../app/lib/heroku/lifted/data/generated/commodities-live.json')
const herokuRecord = require('../../heroku.json')
const { copyOf } = require('../e2e/helpers/journey')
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

test.describe('Heroku journey', () => {
  test('lists the addresses for a postcode the fetched files hold', async ({
    page
  }) => {
    await enterPassword(page)

    await page.goto('/postcode-lookup?postcode=BB4 4AF')

    await expect(
      page.getByTestId('postcode-addresses').getByRole('listitem')
    ).toHaveCount(2)
  })

  test('serves the converted postcode lookup', async ({ page }) => {
    await enterPassword(page)

    await page.goto(
      `/heroku-pages/postcode-lookup?postcode=${POSTCODE_WITH_ADDRESSES}`
    )

    await expect(
      page.getByText(`${ADDRESSES_AT_POSTCODE[0]}, ${POSTCODE_WITH_ADDRESSES}`)
    ).toBeVisible()
  })

  test('offers a species when its everyday name is searched', async ({
    page
  }) => {
    const speciesId = 'abalone-haliotis-iris'
    const everydayName = commonNames.names[speciesId][0]
    const speciesLabel = commodities
      .flatMap((commodity) => commodity.species ?? [])
      .find((species) => species.id === speciesId).label
    await enterPassword(page)

    await page.goto('/testing/what-are-you-importing')
    await page.locator('#commodity-search').pressSequentially(everydayName)

    await expect(
      page
        .locator('#commodity-search-results li')
        .filter({ hasText: speciesLabel })
        .first()
    ).toBeVisible()
  })

  test("shows the lift record's service name in the header", async ({
    page
  }) => {
    await enterPassword(page)

    await page.goto('/design-release-2.1/what-are-you-importing')

    await expect(
      page.getByRole('link', { name: herokuRecord.serviceName })
    ).toBeVisible()
  })
})
