const { test, expect } = require('@playwright/test')
const { copyOf } = require('./helpers/journey')
const { attachFile } = require('./helpers/file-upload')
const { fillTransporterAddress } = require('./helpers/transporter-address')
const {
  chooseSearchResult,
  openManualFields
} = require('./helpers/search-results')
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
  searchOptions
} = require('../../app/lib/converted-heroku/address-search')
const {
  liveCommodities
} = require('../../app/lib/converted-heroku/commodities')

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

const speciesIdOf = (commodityId) =>
  liveCommodities().find(({ id }) => id === commodityId).species[0].id

const CATTLE_SPECIES_ID = 'cattle-bos-taurus'
const cattle = { search: 'cattle', speciesId: CATTLE_SPECIES_ID }
const BEES_SPECIES_ID = speciesIdOf('bees')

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
  const commoditySearch = page.locator('#commodity-search')
  await expect(commoditySearch).toBeEnabled()
  await commoditySearch.fill(search)
  const species = page.locator(`#commodity-species-${speciesId}`)
  await species.check()
  await expect(species).toBeChecked()
  await page
    .getByRole('button', { name: textOf('what-are-you-importing').continue })
    .click()
  await copy.expectHeading(page, 'reason-for-import')
}

const chooseCattle = (page) => chooseCommodity(page, cattle)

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
  const numberField = page.locator('input[name^="numberOfAnimals"]')
  await expect(numberField).toBeEnabled()
  await numberField.fill(numberOfAnimals)
  await page.getByRole('button', { name: consignment.continue }).click()
}

async function saveAnimal(page, { button, earTag, passport, savedCount }) {
  const identification = textOf('animal-identification-details')
  const earTagField = page.getByLabel(
    identification.identifierFields['ear-tag'],
    {
      exact: true
    }
  )
  await expect(earTagField).toBeEnabled()
  await earTagField.fill(earTag)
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
    await chooseSearchResult(page, {
      input: page.locator('#port-of-entry'),
      text: port.name,
      resultName: portLabel
    })
    await page.getByLabel(arrival.meansOfTransport.label).selectOption('Road')
    await page.getByRole('button', { name: arrival.continue }).click()

    await copy.expectHeading(page, 'transit-countries')
    await chooseSearchResult(page, {
      input: page.locator('#transit-country-search'),
      text: 'Belgium',
      resultName: 'Belgium'
    })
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
    await page
      .getByLabel(documents.documentReference.label)
      .fill(DOCUMENT_REFERENCE)
    await page
      .getByLabel(documents.documentTypes.label)
      .selectOption({ label: documents.documentTypes.options[0].text })
    await page.getByLabel(documents.dateOfIssue.label).fill('1/3/2026')
    await attachFile(page, {
      input: page.getByLabel(documents.attachment.label),
      file: {
        name: 'certificate.pdf',
        mimeType: 'application/pdf',
        buffer: Buffer.from('certificate')
      }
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
    .notifications.filter(
      ({ reviewVariant, categoryLabel }) =>
        categoryLabel === 'Live animals' &&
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

  test('view on a submitted notification opens this journey’s review of its answers, read only, going back to the dashboard', async ({
    page
  }) => {
    await declareNotification(page)
    await page
      .getByRole('link', {
        name: textOf('notification-submitted').amend.dashboard
      })
      .click()

    await page
      .locator('.app-dashboard-notification-card')
      .first()
      .getByRole('link', { name: dashboard.card.view })
      .click()

    await expect(page).toHaveURL(
      new RegExp(
        `^[^?]*${copy.pageOf('review-notification').path}\\?submitted=`
      )
    )
    await copy.expectHeading(page, 'review-notification')
    await expect(
      page.locator('.app-review-card').filter({
        hasText: textOf('review-notification').origin.countryOfOrigin
      })
    ).toContainText(COUNTRY_OF_ORIGIN)
    await expect(
      page.getByRole('link', {
        name: textOf('review-notification').cardText.change
      })
    ).toHaveCount(0)
    await page.locator('.govuk-back-link').click()
    await expect(page).toHaveURL(dashboardPath)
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

test.describe('choosing an address on the picker', () => {
  test('the place of origin picker narrows to the searched address and stores the chosen one on the roles and addresses page', async ({
    page
  }) => {
    const [party] = realData
      .parties()
      .filter(({ types }) => types.includes('place-of-origin'))
    await reachConsignmentDetails(page, cattle)
    await page.goto(
      `${copy.base}/consignment-address-select?section=place-of-origin`
    )

    await page
      .getByRole('searchbox', {
        name: textOf('consignment-address-select').searchLabel
      })
      .fill(party.name)

    const rows = page.locator('[data-row-filter-row]:not([hidden])')
    await expect(rows).toHaveCount(1)
    await expect(rows.first()).toContainText(party.name)
    await rows.first().getByRole('radio').check()
    await page
      .getByRole('button', {
        name: textOf('consignment-address-select').continue
      })
      .click()

    await copy.expectHeading(page, 'roles-and-addresses')
    await expect(page.getByText(party.name, { exact: true })).toBeVisible()
  })
})

const SEARCHED_ADDRESS_ID = 'acorn-farm-kirkby'

async function chooseSearchedAddress(page) {
  const lookupWords = textOf('address-book-lookup')
  const option = searchOptions().find(({ id }) => id === SEARCHED_ADDRESS_ID)
  await chooseSearchResult(page, {
    input: page.getByRole('searchbox', { name: lookupWords.search.label }),
    text: option.manual.nameOrOrganisation,
    resultName: option.label
  })
  return option.manual
}

test.describe('adding an address from the picker', () => {
  test('a searched address fills the manual fields, and saving returns to the picker with the added banner and the address chosen', async ({
    page
  }) => {
    const lookupWords = textOf('address-book-lookup')
    const pickerWords = textOf('consignment-address-select')
    await reachConsignmentDetails(page, cattle)
    await page.goto(
      `${copy.base}/consignment-address-select?section=place-of-origin`
    )

    await page.getByRole('button', { name: pickerWords.addAddress }).click()

    await copy.expectHeading(page, 'address-book-lookup')
    const manual = await chooseSearchedAddress(page)
    await expect(
      page.getByLabel(lookupWords.manualFields.addressLine1)
    ).toHaveValue(manual.addressLine1)
    await expect(
      page.getByLabel(lookupWords.manualFields.townOrCity)
    ).toHaveValue(manual.townOrCity)
    await expect(
      page.getByLabel(lookupWords.manualFields.postcode)
    ).toHaveValue(manual.postcode)
    await page.getByRole('button', { name: lookupWords.save.add }).click()

    await expect(
      page.getByText(
        pickerWords.addedBanner.replace('{name}', manual.nameOrOrganisation)
      )
    ).toBeVisible()
    await expect(
      page.getByRole('radio', { name: new RegExp(manual.nameOrOrganisation) })
    ).toBeChecked()
  })
})

test.describe('adding a contact address', () => {
  test('the manual fields opened with their toggle and saved return to the contact address with the added banner and the address chosen', async ({
    page
  }) => {
    const lookupWords = textOf('address-book-lookup')
    const contactWords = textOf('contact-address-for-consignment')
    await reachConsignmentDetails(page, cattle)
    await page.goto(`${copy.base}/contact-address-for-consignment`)

    await page
      .getByRole('link', { name: contactWords.addBranchAddress })
      .click()

    await copy.expectHeading(page, 'address-book-lookup')
    const fields = lookupWords.manualFields
    await openManualFields(page, {
      toggleName: lookupWords.search.manualToggle,
      field: page.getByLabel(fields.nameOrOrganisation)
    })
    await page.getByLabel(fields.nameOrOrganisation).fill('Branch Farm')
    await page.getByLabel(fields.addressLine1).fill('3 Mill Lane')
    await page.getByLabel(fields.townOrCity).fill('York')
    await page.getByLabel(fields.postcode).fill('YO1 1AA')
    await page.getByLabel(fields.email, { exact: true }).fill('b@example.com')
    await page.getByLabel(fields.phone).fill('01904 000000')
    await page.getByRole('button', { name: lookupWords.save.add }).click()

    await copy.expectHeading(page, 'contact-address-for-consignment')
    await expect(
      page.getByText(contactWords.addedBanner.replace('{name}', 'Branch Farm'))
    ).toBeVisible()
    await expect(page.getByRole('radio', { name: /Branch Farm/ })).toBeChecked()
  })
})

test.describe('the CPH number page', () => {
  test('digits typed into the first part fill the three parts, and the saved number shows on the roles and addresses page', async ({
    page
  }) => {
    const words = textOf('cph-number')
    await reachConsignmentDetails(page, cattle)
    await page.goto(`${copy.base}/cph-number`)

    await page
      .getByLabel(words.county, { exact: true })
      .pressSequentially('123456789')

    await expect(page.getByLabel(words.county, { exact: true })).toHaveValue(
      '12'
    )
    await expect(page.getByLabel(words.parish, { exact: true })).toHaveValue(
      '345'
    )
    await expect(page.getByLabel(words.holding, { exact: true })).toHaveValue(
      '6789'
    )
    await page.getByRole('button', { name: words.continue }).click()

    await copy.expectHeading(page, 'roles-and-addresses')
    await expect(page.getByText('12/345/6789', { exact: true })).toBeVisible()
  })
})

test.describe('the transporter page search', () => {
  test('typing a transporter name leaves that transporter as the only row shown', async ({
    page
  }) => {
    const [listedTransporter] = realData.transporters()
    await reachConsignmentDetails(page, cattle)
    await page.goto(`${copy.base}/transporter`)

    await page
      .getByRole('searchbox', { name: textOf('transporter').search.label })
      .fill(listedTransporter.name)

    const rows = page.locator('[data-row-filter-row]:not([hidden])')
    await expect(rows).toHaveCount(1)
    await expect(rows.first()).toContainText(listedTransporter.name)
  })
})

const dog = { search: 'dog', speciesId: speciesIdOf('dog') }

test.describe('the permanent address page', () => {
  test('choosing a new address opens the new address fields and hides its hint', async ({
    page
  }) => {
    const words = textOf('permanent-address-animals')
    await reachConsignmentDetails(page, dog)
    await continueFromConsignmentDetails(page, '1')
    await page.goto(`${copy.base}/permanent-address-animals`)

    await expect(page.getByText(words.newAddressHint)).toBeVisible()
    await page.getByRole('radio', { name: words.newAddress }).check()

    await expect(page.getByLabel(words.fields.name)).toBeVisible()
    await expect(page.getByText(words.newAddressHint)).toBeHidden()
  })

  test('choosing the same as the place of destination with no destination chosen is refused with the no-destination error', async ({
    page
  }) => {
    const words = textOf('permanent-address-animals')
    await reachConsignmentDetails(page, dog)
    await continueFromConsignmentDetails(page, '1')
    await page.goto(`${copy.base}/permanent-address-animals`)

    await page.getByRole('radio', { name: words.sameAsDestination }).check()
    await page.getByRole('button', { name: words.continue }).click()

    await expect(
      page.getByText(words.errors.noDestination).first()
    ).toBeVisible()
  })

  test('the same as the place of destination, with a destination chosen on the picker, shows the destination in the permanent address section', async ({
    page
  }) => {
    const words = textOf('permanent-address-animals')
    const [destination] = realData
      .parties()
      .filter(({ types }) => types.includes('place-of-destination'))
    await reachConsignmentDetails(page, dog)
    await continueFromConsignmentDetails(page, '1')
    await page.goto(
      `${copy.base}/consignment-address-select?section=place-of-destination`
    )
    await page
      .getByRole('searchbox', {
        name: textOf('consignment-address-select').searchLabel
      })
      .fill(destination.name)
    await page
      .locator('[data-row-filter-row]:not([hidden])')
      .first()
      .getByRole('radio')
      .check()
    await page
      .getByRole('button', {
        name: textOf('consignment-address-select').continue
      })
      .click()
    await copy.expectHeading(page, 'roles-and-addresses')

    await page.goto(`${copy.base}/permanent-address-animals`)
    await page.getByRole('radio', { name: words.sameAsDestination }).check()
    await page.getByRole('button', { name: words.continue }).click()

    await copy.expectHeading(page, 'roles-and-addresses')
    await expect(
      page
        .locator('.app-roles-and-addresses-page__section')
        .last()
        .getByText(destination.name, { exact: true })
    ).toBeVisible()
  })
})

async function startAddingTransporter(page, optionValue) {
  const typeWords = textOf('transporter-add')
  const option = typeWords.options.find(({ value }) => value === optionValue)
  await reachConsignmentDetails(page, cattle)
  await page.goto(`${copy.base}/transporter`)
  await page
    .getByRole('button', { name: textOf('transporter').addTransporter })
    .click()

  await copy.expectHeading(page, 'transporter-add')
  await page.getByRole('radio', { name: option.text }).check()
  await page.getByRole('button', { name: typeWords.continue }).click()
}

test.describe('adding a transporter', () => {
  test('Commercial then the commercial form saved lands on the transporter page with the success banner and the new transporter chosen', async ({
    page
  }) => {
    const commercialWords = textOf('transporter-add-commercial')
    const { fields } = commercialWords
    await startAddingTransporter(page, 'commercial')

    await copy.expectHeading(page, 'transporter-add-commercial')
    await page.getByLabel(fields.authorisationNumber).fill('NI-AUTH-001')
    await fillTransporterAddress(page, fields, {
      nameOrOrganisation: 'Kent Haulage',
      addressLine1: '4 Dock Road',
      townOrCity: 'Belfast',
      postcode: 'BT1 1AA',
      email: 'k@example.com',
      phone: '02890 000000'
    })
    await page.getByRole('button', { name: commercialWords.continue }).click()

    await copy.expectHeading(page, 'transporter')
    await expect(
      page.getByText(
        textOf('transporter').addedBanner.replace('{name}', 'Kent haulage')
      )
    ).toBeVisible()
    await expect(
      page.getByRole('radio', { name: /Kent Haulage/ })
    ).toBeChecked()
  })

  test('a private transporter added from the transporter page is listed and chosen, with the added banner', async ({
    page
  }) => {
    const privateWords = textOf('transporter-add-private')
    await startAddingTransporter(page, 'private')

    await copy.expectHeading(page, 'transporter-add-private')
    await fillTransporterAddress(page, privateWords.fields, {
      nameOrOrganisation: 'Jo Haulier',
      addressLine1: '2 Mill Lane',
      townOrCity: 'York',
      postcode: 'YO1 1AA',
      email: 'jo@example.com',
      phone: '01904 000000'
    })
    await page.getByRole('button', { name: privateWords.continue }).click()

    await copy.expectHeading(page, 'transporter')
    await expect(
      page.getByText(
        textOf('transporter').addedBanner.replace('{name}', 'Jo haulier')
      )
    ).toBeVisible()
    await expect(page.getByRole('radio', { name: /Jo Haulier/ })).toBeChecked()
  })

  test('opening the commercial page with private chosen lands on the type page', async ({
    page
  }) => {
    const typeWords = textOf('transporter-add')
    await reachConsignmentDetails(page, cattle)
    await page.goto(`${copy.base}/transporter-add`)
    await page.getByRole('radio', { name: typeWords.options[0].text }).check()
    await page.getByRole('button', { name: typeWords.continue }).click()

    await page.goto(`${copy.base}/transporter-add-commercial`)

    await copy.expectHeading(page, 'transporter-add')
  })
})

test.describe('the reason for import reveal', () => {
  test('choosing a reason with a follow-up opens it and hides that reason hint', async ({
    page
  }) => {
    await reachWhatAreYouImporting(page)
    await chooseCommodity(page, cattle)
    const reasons = page.locator(
      '.govuk-radios__item:has(.govuk-radios__hint) input[name="importReason"][aria-controls]'
    )
    const reason = reasons.first()

    await reason.check()

    const conditional = page.locator(
      `#${await reason.getAttribute('aria-controls')}`
    )
    await expect(conditional).not.toHaveClass(
      /govuk-radios__conditional--hidden/
    )
    await expect(
      reason.locator('xpath=../*[contains(@class, "govuk-radios__hint")]')
    ).toBeHidden()
  })
})

test.describe('the address book header link', () => {
  test('the header link opens the address book', async ({ page }) => {
    await reachWhatAreYouImporting(page)

    await page
      .getByRole('link', { name: copy.journey.header.menu.links[1].text })
      .click()

    await copy.expectHeading(page, 'address-book')
  })
})

test.describe('the address book', () => {
  const ENTRY_NAME = 'Tech Imports Ltd'
  const SHOWN_ENTRY_NAME = 'Tech imports ltd'
  const ENTRY_TYPE = 'place-of-destination'
  const words = textOf('address-book')

  const entryRow = (page) =>
    page.locator('.app-address-book-table__row', { hasText: ENTRY_NAME })

  async function viewEntry(page) {
    await entryRow(page).getByRole('link', { name: words.table.view }).click()
    await expect(
      page.getByRole('heading', { name: ENTRY_NAME, exact: true })
    ).toBeVisible()
  }

  test.beforeEach(async ({ page }) => {
    await reachWhatAreYouImporting(page)
    await page.goto(`${copy.base}/address-book`)
    await copy.expectHeading(page, 'address-book')
  })

  test('the type filter narrows the list to the entries of that type', async ({
    page
  }) => {
    const typeSelect = page.getByLabel(words.typeLabel, { exact: true })
    await expect(async () => {
      await typeSelect.selectOption(ENTRY_TYPE)
      await expect(page).toHaveURL(new RegExp(`type=${ENTRY_TYPE}`), {
        timeout: 1000
      })
    }).toPass()

    const typeCells = page.locator(
      '.app-address-book-table__row td:nth-child(2)'
    )
    await expect(typeCells.first()).toBeVisible()
    for (const cell of await typeCells.all()) {
      await expect(cell).toContainText(words.addressTypeLabels[ENTRY_TYPE])
    }
  })

  test('an entry can be viewed with its name and address', async ({ page }) => {
    await viewEntry(page)

    await expect(
      page.locator('.app-address-book-view-page__summary-list')
    ).toContainText('18 Dockside Road')
  })

  test('an entry changed to another town shows that town on its view, with the updated banner', async ({
    page
  }) => {
    const viewWords = textOf('address-book-view')
    const lookupWords = textOf('address-book-lookup')
    await viewEntry(page)

    await page.getByRole('button', { name: viewWords.edit }).click()
    await page
      .getByLabel(lookupWords.manualFields.townOrCity, { exact: true })
      .fill('Testville')
    await page.getByRole('button', { name: lookupWords.save.change }).click()

    await copy.expectHeading(page, 'address-book')
    await expect(
      page.getByText(words.banner.updated.replace('{name}', SHOWN_ENTRY_NAME))
    ).toBeVisible()
    await viewEntry(page)
    await expect(
      page.locator('.app-address-book-view-page__summary-list')
    ).toContainText('Testville')
  })

  test('an entry deleted is gone from the list, with the deleted banner', async ({
    page
  }) => {
    const viewWords = textOf('address-book-view')
    await viewEntry(page)

    await page.getByRole('button', { name: viewWords.delete }).click()
    await page
      .getByRole('button', { name: textOf('delete-address').confirm })
      .click()

    await copy.expectHeading(page, 'address-book')
    await expect(
      page.getByText(words.banner.deleted.replace('{name}', SHOWN_ENTRY_NAME))
    ).toBeVisible()
    await expect(entryRow(page)).toHaveCount(0)
  })
})
