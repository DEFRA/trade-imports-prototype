const { execFileSync } = require('child_process')
const { test, expect, request } = require('@playwright/test')
const commonNames = require('../../app/assets/data/common-names-live.json')
const commodities = require('../../app/lib/heroku/lifted/data/generated/commodities-live.json')
const herokuRecord = require('../../heroku.json')

const container = () => process.env.IMAGE_CONTAINER

const inContainer = (...command) =>
  execFileSync('docker', ['exec', container(), ...command], {
    encoding: 'utf8'
  }).trim()

const runtimeRecord = () =>
  JSON.parse(inContainer('cat', '/home/node/.real-frontends/runtime.json'))

const connectionResult = (address, port) =>
  inContainer(
    'node',
    '-e',
    `require('net').connect(${port}, '${address}').on('connect', () => { console.log('connected'); process.exit(0) }).on('error', () => { console.log('refused'); process.exit(0) })`
  )

const enterPassword = async (page) => {
  await page.goto('/manage-prototype/password')
  await page.getByLabel('Password').fill(process.env.PROTOTYPE_TEST_PASSWORD)
  await page.getByRole('button', { name: 'Continue' }).click()
}

test('opens a real plants journey page through the light tool with the password', async ({
  page
}) => {
  await enterPassword(page)

  await page.goto('/high-risk-plants')
  await page.goto('/auth/stub-sign-in')

  await expect(page).toHaveURL(/\/high-risk-plants(\/|$)/)
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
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

test('refuses a connection to each real frontend port on the container address', async () => {
  const address = inContainer('hostname', '-i').split(/\s+/)[0]

  for (const overlay of runtimeRecord().overlays.filter(
    (entry) => !entry.error
  )) {
    expect(connectionResult(address, overlay.port), overlay.id).toBe('refused')
    expect(connectionResult('127.0.0.1', overlay.port), overlay.id).toBe(
      'connected'
    )
  }
})

test('asks a request with no password for the password', async ({
  baseURL
}) => {
  const anonymous = await request.newContext({ baseURL })

  for (const path of ['/high-risk-plants', '/auth/stub-sign-in']) {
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
