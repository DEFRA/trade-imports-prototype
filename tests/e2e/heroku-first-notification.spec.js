const { test, expect } = require('@playwright/test')
const { copyOf } = require('./helpers/journey')
const {
  everyPageIsOnTheConvertedLayout
} = require('./helpers/converted-layout')
const {
  readCannedYaml
} = require('../../app/lib/converted-heroku/read-canned-yaml')
const {
  readHerokuOnlyData
} = require('../../app/lib/converted-heroku/heroku-only-data')

const JOURNEY_ID = 'heroku-first-notification'
const copy = copyOf(JOURNEY_ID)

const { sections } = readCannedYaml({
  journeyId: 'heroku-pages',
  pageId: 'index',
  fileName: 'versions.yaml'
})
const rootVersion = sections
  .flatMap((section) => section.versions)
  .find((version) => version.href.startsWith(copy.base))

const textOf = (id) => copy.pageOf(id).content.text

const COUNTRY_OF_ORIGIN = copy.sampleAnswer('countryOfOrigin')
const REGION_PREFIX = readHerokuOnlyData('country-region-prefixes')[
  COUNTRY_OF_ORIGIN
]
const CATTLE_COMMODITY = readHerokuOnlyData('live-commodity-rows').find(
  (commodity) => commodity.id === 'cattle'
)

async function chooseCountry(page, search, country) {
  await page.getByRole('searchbox', { name: search }).fill(country)
  await page.getByRole('button', { name: country, exact: true }).click()
}

everyPageIsOnTheConvertedLayout([JOURNEY_ID])

test.describe('starting from the index of versions', () => {
  test('the root version opens the origin page with a draft reference', async ({
    page
  }) => {
    await page.goto('/heroku-pages/index')

    await page
      .getByRole('link', { name: rootVersion.title, exact: true })
      .click()

    await expect(page).toHaveURL(
      `${copy.base}/${copy.pageOf('origin-of-the-import').id}`
    )
    await copy.expectHeading(page, 'origin-of-the-import')
    await expect(
      page.locator('.app-notification-status__reference')
    ).toHaveText(/^GBN-AG-26-[A-Z0-9]{6}$/)
    await expect(
      page.locator('.app-notification-status .govuk-tag')
    ).toHaveText(textOf('origin-of-the-import').notificationStatus.draft)
  })
})

test.describe('the origin of the import page', () => {
  test('chosen country shows its region of origin code prefix and the code is saved', async ({
    page
  }) => {
    const { country, regionOfOrigin } = textOf('origin-of-the-import')
    await page.goto(`${copy.base}/start`)

    await chooseCountry(page, country.searchPlaceholder, COUNTRY_OF_ORIGIN)
    await page.getByRole('radio', { name: regionOfOrigin.yes }).check()
    await expect(page.locator('#region-of-origin-code-prefix')).toHaveText(
      REGION_PREFIX
    )
    await page.getByLabel(regionOfOrigin.codeLabel).fill('a1')
    await page
      .getByRole('button', { name: textOf('origin-of-the-import').continue })
      .click()
    await page.goto(`${copy.base}/origin-of-the-import`)

    await expect(page.getByLabel(regionOfOrigin.codeLabel)).toHaveValue('A1')
    await expect(page.locator('#country-of-origin')).toHaveValue(
      COUNTRY_OF_ORIGIN
    )
  })

  test('yes with no region code shows the error from the page file', async ({
    page
  }) => {
    const { regionOfOrigin, continue: continueText } = textOf(
      'origin-of-the-import'
    )
    await page.goto(`${copy.base}/start`)

    await page.getByRole('radio', { name: regionOfOrigin.yes }).check()
    await page.getByRole('button', { name: continueText }).click()

    await expect(
      page.getByRole('link', { name: regionOfOrigin.codeMissingError })
    ).toBeVisible()
  })
})

const CATTLE_SPECIES_ID = 'cattle-bos-taurus'

async function reachWhatAreYouImporting(page) {
  const {
    country,
    regionOfOrigin,
    continue: continueText
  } = textOf('origin-of-the-import')
  await page.goto(`${copy.base}/start`)
  await chooseCountry(page, country.searchPlaceholder, COUNTRY_OF_ORIGIN)
  await page
    .getByRole('radio', { name: regionOfOrigin.no, exact: true })
    .check()
  await page.getByRole('button', { name: continueText }).click()
}

async function chooseCattle(page) {
  await page.locator('#commodity-search').fill('cattle')
  await page.locator(`#commodity-species-${CATTLE_SPECIES_ID}`).check()
  await page
    .getByRole('button', { name: textOf('what-are-you-importing').continue })
    .click()
  await copy.expectHeading(page, 'reason-for-import')
}

test.describe('the flow from the origin to the consignment details', () => {
  test('a chosen commodity, a reason with a follow-up and the number of animals reach the lifted animal identification page', async ({
    page
  }) => {
    const reason = textOf('reason-for-import')
    const consignment = textOf('consignment-details')
    await reachWhatAreYouImporting(page)
    await copy.expectHeading(page, 'what-are-you-importing')

    await chooseCattle(page)

    await copy.expectHeading(page, 'reason-for-import')
    await page.getByRole('radio', { name: reason.reasons[0].text }).check()
    const purpose = reason.internalMarket.purposes[2]
    await page.getByRole('radio', { name: purpose.text }).check()
    await page.getByRole('button', { name: reason.continue }).click()

    await copy.expectHeading(page, 'consignment-details')
    await expect(
      page.getByText(CATTLE_COMMODITY.code, { exact: true })
    ).toBeVisible()
    await expect(
      page.getByLabel(consignment.numberOfPackages.label)
    ).toBeVisible()
    await page.locator(`#number-of-animals-${CATTLE_SPECIES_ID}`).fill('3')
    await page.getByRole('button', { name: consignment.continue }).click()

    await expect(page).toHaveURL(/\/animal-identification-details$/)
    await expect(
      page.getByRole('heading', {
        name: `${CATTLE_COMMODITY.name} (${CATTLE_COMMODITY.code})`
      })
    ).toBeVisible()
  })

  test('a reason chosen without its follow-up shows the error from the page file', async ({
    page
  }) => {
    const reason = textOf('reason-for-import')
    await reachWhatAreYouImporting(page)
    await chooseCattle(page)

    await page.getByRole('radio', { name: reason.reasons[0].text }).check()
    await page.getByRole('button', { name: reason.continue }).click()

    await expect(
      page.getByRole('link', { name: reason.errors.internalMarketPurpose })
    ).toBeVisible()
  })

  test('no commodity chosen shows the error from the page file', async ({
    page
  }) => {
    await reachWhatAreYouImporting(page)

    await page
      .getByRole('button', { name: textOf('what-are-you-importing').continue })
      .click()

    await expect(
      page.getByRole('link', {
        name: textOf('what-are-you-importing').search.missingError
      })
    ).toBeVisible()
  })

  test('a missing number of animals shows the error for that species', async ({
    page
  }) => {
    const consignment = textOf('consignment-details')
    await reachWhatAreYouImporting(page)
    await chooseCattle(page)
    await page
      .getByRole('button', { name: textOf('reason-for-import').continue })
      .click()
    await copy.expectHeading(page, 'consignment-details')

    await page.getByRole('button', { name: consignment.continue }).click()

    await expect(
      page.getByRole('link', {
        name: consignment.errors.numberOfAnimalsMissing
      })
    ).toBeVisible()
  })

  test('removing the only commodity returns to what are you importing', async ({
    page
  }) => {
    await reachWhatAreYouImporting(page)
    await chooseCattle(page)
    await page
      .getByRole('button', { name: textOf('reason-for-import').continue })
      .click()
    await copy.expectHeading(page, 'consignment-details')

    await page
      .getByRole('button', { name: textOf('consignment-details').remove })
      .click()

    await copy.expectHeading(page, 'what-are-you-importing')
  })
})

test.describe('save and return to overview', () => {
  for (const id of [
    'what-are-you-importing',
    'reason-for-import',
    'consignment-details'
  ]) {
    test(`${id} offers the button and the cancel link from its page file`, async ({
      page
    }) => {
      const words = textOf(id)
      await reachWhatAreYouImporting(page)
      await chooseCattle(page)
      await page.goto(`${copy.base}/${id}`)

      await expect(
        page.getByRole('button', { name: words.saveAndReturn })
      ).toBeVisible()
      await expect(
        page.getByRole('link', { name: words.cancelAndReturn })
      ).toHaveAttribute('href', '/notification-hub')
    })
  }

  test('pressing it on reason for import with nothing answered lands on the overview address', async ({
    page
  }) => {
    await reachWhatAreYouImporting(page)
    await chooseCattle(page)

    await page
      .getByRole('button', {
        name: textOf('reason-for-import').saveAndReturn
      })
      .click()

    expect(new URL(page.url()).pathname).toBe('/notification-hub')
  })
})

test.describe('a page opened for the first time', () => {
  test('shows its heading and no error summary', async ({ page }) => {
    await reachWhatAreYouImporting(page)

    await copy.expectHeading(page, 'what-are-you-importing')
    await expect(
      page.getByRole('heading', {
        name: textOf('what-are-you-importing').errorSummaryTitle
      })
    ).toHaveCount(0)
  })
})
