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

const realData = require('../../app/lib/converted-heroku/real-data')
const {
  liveCommodities
} = require('../../app/lib/heroku-first-notification/commodities')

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

const DOCUMENT_REFERENCE = 'DOC-001'
const consignmentAddressSections = readHerokuOnlyData(
  'consignment-address-section-ids-by-commodity-code'
)
const consignmentAddressHeadings = (
  consignmentAddressSections.byCommodityCode[CATTLE_COMMODITY.code] ??
  consignmentAddressSections.default
).map((sectionId) => textOf('roles-and-addresses').sections[sectionId].heading)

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
const BEES_SPECIES_ID = liveCommodities().find(({ id }) => id === 'bees')
  .species[0].id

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

async function chooseCommodity(page, { search, speciesId }) {
  await page.locator('#commodity-search').fill(search)
  await page.locator(`#commodity-species-${speciesId}`).check()
  await page
    .getByRole('button', { name: textOf('what-are-you-importing').continue })
    .click()
  await copy.expectHeading(page, 'reason-for-import')
}

const chooseCattle = (page) =>
  chooseCommodity(page, { search: 'cattle', speciesId: CATTLE_SPECIES_ID })

async function reachConsignmentDetails(page, commodity) {
  await reachWhatAreYouImporting(page)
  await chooseCommodity(page, commodity)
  await page
    .getByRole('button', { name: textOf('reason-for-import').continue })
    .click()
  await copy.expectHeading(page, 'consignment-details')
}

async function continueFromConsignmentDetails(page, numberOfAnimals) {
  const consignment = textOf('consignment-details')
  await page.waitForLoadState('networkidle')
  await page.locator('input[name^="numberOfAnimals"]').fill(numberOfAnimals)
  await page.getByRole('button', { name: consignment.continue }).click()
}

async function saveAnimal(page, { button, earTag, passport, savedCount }) {
  const identification = textOf('animal-identification-details')
  await page.waitForLoadState('networkidle')
  await page
    .getByLabel(identification.identifierFields['ear-tag'], { exact: true })
    .fill(earTag)
  await page
    .getByLabel(identification.identifierFields.passport, { exact: true })
    .fill(passport)
  await page.getByRole('button', { name: button }).click()
  await expect(
    page.getByRole('button', { name: identification.savedAnimals.remove })
  ).toHaveCount(savedCount)
}

test.describe('the flow from the origin of the import through the converted pages to the review of the notification', () => {
  test('a notification built from the origin to the contact address reaches a review that shows the document and the contact address', async ({
    page
  }) => {
    const reason = textOf('reason-for-import')
    const consignment = textOf('consignment-details')
    const identification = textOf('animal-identification-details')
    const additional = textOf('additional-animal-details')
    const arrival = textOf('arrival-details')
    const transit = textOf('transit-countries')
    const transporter = textOf('transporter')
    const documents = textOf('upload-documents')
    const [contactAddress] = readHerokuOnlyData('contact-addresses')
    const [port] = realData.portsOfEntry()
    const portLabel = `${port.name} - ${port.code}`
    const [listedTransporter] = realData.transporters()
    await reachWhatAreYouImporting(page)
    await copy.expectHeading(page, 'what-are-you-importing')

    await chooseCattle(page)

    await copy.expectHeading(page, 'reason-for-import')
    await page.waitForLoadState('load')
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
    await continueFromConsignmentDetails(page, '2')

    await copy.expectHeading(page, 'animal-identification-details')
    await expect(
      page.getByRole('heading', {
        name: `${CATTLE_COMMODITY.name} (${CATTLE_COMMODITY.code})`
      })
    ).toBeVisible()
    await saveAnimal(page, {
      button: identification.saveAndAddAnother,
      earTag: 'UK1',
      passport: 'P1',
      savedCount: 1
    })
    await saveAnimal(page, {
      button: identification.saveAndFinish,
      earTag: 'UK2',
      passport: 'P2',
      savedCount: 2
    })
    await expect(
      page.getByRole('button', { name: identification.savedAnimals.remove })
    ).toHaveCount(2)
    await page.getByRole('button', { name: identification.continue }).click()

    await copy.expectHeading(page, 'additional-animal-details')
    await page
      .getByRole('radio', {
        name: additional.certificationPurpose.options[0].text
      })
      .check()
    await page
      .getByRole('radio', {
        name: additional.unweanedAnimals.options[1].text,
        exact: true
      })
      .check()
    await page.getByRole('button', { name: additional.continue }).click()

    await copy.expectHeading(page, 'arrival-details')
    await page.waitForLoadState('load')
    await page.locator('#port-of-entry').fill(port.name)
    await page.getByRole('button', { name: portLabel, exact: true }).click()
    await page.getByLabel(arrival.meansOfTransport.label).selectOption('Road')
    await page.getByRole('button', { name: arrival.continue }).click()

    await copy.expectHeading(page, 'transit-countries')
    await page.waitForLoadState('load')
    await page.locator('#transit-country-search').fill('Belgium')
    await page.getByRole('button', { name: 'Belgium', exact: true }).click()
    await expect(page.locator('[data-transit-country="Belgium"]')).toBeVisible()
    await page.getByRole('button', { name: transit.continue }).click()

    await copy.expectHeading(page, 'transporter')
    await page
      .getByRole('radio', {
        name: transporter.table.selectRow.replace(
          '{name}',
          listedTransporter.name
        )
      })
      .check()
    await page.getByRole('button', { name: transporter.continue }).click()

    await copy.expectHeading(page, 'upload-documents')
    await page.waitForLoadState('load')
    await page
      .getByLabel(documents.documentReference.label)
      .fill(DOCUMENT_REFERENCE)
    await page
      .getByLabel(documents.documentTypes.label)
      .selectOption({ label: documents.documentTypes.options[0].text })
    await page.getByLabel(documents.dateOfIssue.label).fill('1/3/2026')
    await page.getByLabel(documents.attachment.label).setInputFiles({
      name: 'certificate.pdf',
      mimeType: 'application/pdf',
      buffer: Buffer.from('certificate')
    })
    await page
      .getByRole('button', { name: documents.saveAndAddAnother })
      .click()
    await expect(
      page.getByRole('cell', { name: DOCUMENT_REFERENCE, exact: true })
    ).toBeVisible()
    await page.getByRole('button', { name: documents.continue }).click()

    await copy.expectHeading(page, 'roles-and-addresses')
    for (const heading of consignmentAddressHeadings) {
      await expect(
        page.getByRole('heading', { name: heading, exact: true })
      ).toBeVisible()
    }
    await page
      .getByRole('button', { name: textOf('roles-and-addresses').continue })
      .click()

    await copy.expectHeading(page, 'contact-address-for-consignment')
    await page.getByRole('radio', { name: contactAddress.name }).check()
    await page
      .getByRole('button', {
        name: textOf('contact-address-for-consignment').continue
      })
      .click()

    await copy.expectHeading(page, 'review-notification')
    await expect(page.getByText(DOCUMENT_REFERENCE)).toBeVisible()
    await expect(page.getByText(contactAddress.name)).toBeVisible()
  })
})

test.describe('the declaration and the submitted page', () => {
  test('a ticked declaration submits the notification and shows its reference', async ({
    page
  }) => {
    await reachWhatAreYouImporting(page)
    const draftReference = await page
      .locator('.app-notification-status__reference')
      .innerText()
    await page.goto(copy.pageOf('declaration').path)
    await copy.expectHeading(page, 'declaration')

    await page
      .getByRole('button', { name: textOf('declaration').continue })
      .click()
    await expect(
      page.getByRole('link', {
        name: textOf('declaration').errors.declarationConfirmed
      })
    ).toBeVisible()

    await page.getByRole('checkbox').check()
    await page
      .getByRole('button', { name: textOf('declaration').continue })
      .click()

    await copy.expectHeading(page, 'notification-submitted')
    const submitted = textOf('notification-submitted')
    await expect(page.locator('.govuk-panel__body')).toContainText(
      submitted.referenceLabel
    )
    await expect(page.locator('.govuk-panel__body strong')).toHaveText(
      draftReference
    )
    await expect(page.getByText(submitted.followUps.attachItahc)).toBeVisible()
  })
})

test.describe('the branches from the consignment details and the arrival details', () => {
  test('a commodity with no identification fields goes from the consignment details to the additional details, which go back to the consignment details', async ({
    page
  }) => {
    await reachConsignmentDetails(page, {
      search: 'bees',
      speciesId: BEES_SPECIES_ID
    })

    await continueFromConsignmentDetails(page, '5')

    await copy.expectHeading(page, 'additional-animal-details')
    await expect(page.locator('nav[aria-label="Back"] a')).toHaveAttribute(
      'href',
      `${copy.base}/consignment-details`
    )
  })

  test('air goes from the arrival details straight to the transporter', async ({
    page
  }) => {
    const arrival = textOf('arrival-details')
    await reachWhatAreYouImporting(page)
    await page.goto(`${copy.base}/arrival-details`)

    await page.getByLabel(arrival.meansOfTransport.label).selectOption('Air')
    await page.getByRole('button', { name: arrival.continue }).click()

    await copy.expectHeading(page, 'transporter')
  })
})

test.describe('the pages from what are you importing to the consignment details', () => {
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
    'consignment-details',
    'animal-identification-details',
    'additional-animal-details',
    'arrival-details',
    'transit-countries',
    'transporter',
    'upload-documents',
    'roles-and-addresses'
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
      ).toHaveAttribute('href', copy.pageOf('notification-hub').path)
    })
  }

  test('pressing it on reason for import with nothing answered lands on the overview with the reason task to do', async ({
    page
  }) => {
    const overview = textOf('notification-hub')
    await reachWhatAreYouImporting(page)
    await chooseCattle(page)

    await page
      .getByRole('button', {
        name: textOf('reason-for-import').saveAndReturn
      })
      .click()

    await expect(page).toHaveURL(copy.pageOf('notification-hub').path)
    await copy.expectHeading(page, 'notification-hub')
    await expect(
      page.locator('.app-notification-hub-tasklist__item', {
        hasText: overview.sections.about.tasks.importReason
      })
    ).toContainText(overview.status.todo)
  })
})

test.describe('the notification overview', () => {
  const overview = textOf('notification-hub')

  async function openOverview(page) {
    await reachWhatAreYouImporting(page)
    await chooseCattle(page)
    await page.goto(copy.pageOf('notification-hub').path)
  }

  test('a task link opens the converted page of that task', async ({
    page
  }) => {
    await openOverview(page)

    await page
      .getByRole('link', { name: overview.sections.transport.tasks.arrival })
      .click()

    await expect(page).toHaveURL(copy.pageOf('arrival-details').path)
    await copy.expectHeading(page, 'arrival-details')
  })

  test('review and submit opens the review of the notification', async ({
    page
  }) => {
    await openOverview(page)

    await page.getByRole('button', { name: overview.reviewAndSubmit }).click()

    await copy.expectHeading(page, 'review-notification')
  })

  test('return to dashboard opens the dashboard', async ({ page }) => {
    await openOverview(page)

    await page.getByRole('button', { name: overview.returnToDashboard }).click()

    await copy.expectHeading(page, 'dashboard')
  })
})

test.describe('the dashboard', () => {
  const dashboard = textOf('dashboard')
  const dashboardPath = copy.pageOf('dashboard').path
  const exampleReferences = readHerokuOnlyData('dashboard-notifications')
    .notifications.filter(({ reviewVariant }) =>
      ['submitted', 'action-required'].includes(reviewVariant)
    )
    .map(({ reference }) => reference)
  const dashboardLinkText = copy.journey.header.menu.links[0].text

  async function declareNotification(page) {
    await reachWhatAreYouImporting(page)
    const reference = await page
      .locator('.app-notification-status__reference')
      .innerText()
    await page.goto(copy.pageOf('declaration').path)
    await page.getByRole('checkbox').check()
    await page
      .getByRole('button', { name: textOf('declaration').continue })
      .click()
    await copy.expectHeading(page, 'notification-submitted')
    return reference
  }

  test('the header menu opens the dashboard with its item marked current and the examples listed', async ({
    page
  }) => {
    await reachWhatAreYouImporting(page)

    await page.getByRole('link', { name: dashboardLinkText }).click()

    await expect(page).toHaveURL(dashboardPath)
    await copy.expectHeading(page, 'dashboard')
    await expect(
      page.getByRole('link', { name: dashboardLinkText })
    ).toHaveAttribute('aria-current', 'true')
    await expect(
      page.locator('.app-dashboard-notification-card__reference')
    ).toHaveText(exampleReferences)
  })

  test('the service name opens the dashboard', async ({ page }) => {
    await reachWhatAreYouImporting(page)

    await page
      .getByRole('link', { name: copy.serviceName('dashboard') })
      .click()

    await expect(page).toHaveURL(dashboardPath)
  })

  test('return to your dashboard on the submitted page lists the new notification first', async ({
    page
  }) => {
    const reference = await declareNotification(page)

    await page
      .getByRole('link', {
        name: textOf('notification-submitted').amend.dashboard
      })
      .click()

    await expect(page).toHaveURL(dashboardPath)
    await expect(
      page.locator('.app-dashboard-notification-card__reference').first()
    ).toHaveText(reference)
  })

  test('create a new notification opens the origin page', async ({ page }) => {
    await page.goto(dashboardPath)

    await page
      .getByRole('button', { name: dashboard.createNotification })
      .click()

    await copy.expectHeading(page, 'origin-of-the-import')
  })
})

test.describe('the upload documents page', () => {
  test('a missing attachment names the one attachment field and describes it with the error', async ({
    page
  }) => {
    const documents = textOf('upload-documents')
    await reachWhatAreYouImporting(page)
    await page.goto(`${copy.base}/upload-documents`)

    await page
      .getByLabel(documents.documentReference.label)
      .fill(DOCUMENT_REFERENCE)
    await page
      .getByLabel(documents.documentTypes.label)
      .selectOption({ label: documents.documentTypes.options[0].text })
    await page.getByLabel(documents.dateOfIssue.label).fill('1/3/2026')
    await page.getByRole('button', { name: documents.continue }).click()

    const attachment = page.getByLabel(documents.attachment.label)
    await expect(attachment).toHaveCount(1)
    await expect(attachment).toHaveAccessibleDescription(
      `${documents.errorPrefix} ${documents.errors.attachment}`
    )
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
