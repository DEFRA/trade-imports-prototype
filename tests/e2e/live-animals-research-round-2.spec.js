const { test, expect } = require('@playwright/test')
const { copyOf } = require('./helpers/journey')
const { journeyCard } = require('./helpers/journey-card')
const {
  everyPageIsOnTheConvertedLayout
} = require('./helpers/converted-layout')
const {
  answerOrigin,
  answerWhatAreYouImporting,
  chooseNotificationType,
  statusReference,
  statusTag
} = require('./helpers/notification-pages')
const {
  readHerokuOnlyData
} = require('../../app/lib/converted-heroku/heroku-only-data')
const {
  readConversionRecord
} = require('../../app/lib/heroku/conversion-check')

const journeyId = 'live-animals-research-round-2'
const copy = copyOf(journeyId)
const {
  base,
  expectHeading,
  expectOnPage,
  journey,
  pageSampleAnswer,
  sampleAnswer,
  text
} = copy
const importNotification = copyOf('import-notification')

const germinalWalkAnswers = readConversionRecord()
  .pairs.find(({ id }) => id === journeyId)
  .walks.find(({ convertedStart }) =>
    convertedStart.endsWith('?category=germinal-products')
  ).answers
const [germinalSpecies] = Object.keys(germinalWalkAnswers.germinalQuantity)
const [liveSpecies] = journey.preview.data.selectedSpecies

const typeNameOf = (notificationType) =>
  journey.text.notificationTypeNames[notificationType]

const listedReason = (value) =>
  text('reason-for-import', 'reasons').find((reason) => reason.value === value)

const internalMarketWords = () => text('reason-for-import', 'internalMarket')

const previewPurpose = () =>
  internalMarketWords().purposes.find(
    ({ value }) => value === sampleAnswer('internalMarketPurpose')
  )

const commoditySearchText = pageSampleAnswer(
  'what-are-you-importing',
  'commoditySearch'
)

async function answerReasonForImport(page) {
  await page
    .getByRole('radio', {
      name: listedReason(sampleAnswer('importReason')).text,
      exact: true
    })
    .check()
  await page
    .getByRole('radio', { name: previewPurpose().text, exact: true })
    .check()
  await page
    .getByRole('button', { name: text('reason-for-import', 'continue') })
    .click()
}

async function answerGerminalConsignmentDetails(page) {
  await page
    .locator(`input[name="germinalQuantity[${germinalSpecies}]"]`)
    .fill(germinalWalkAnswers.germinalQuantity[germinalSpecies])
  await page
    .locator(`input[name="germinalPackages[${germinalSpecies}]"]`)
    .fill(germinalWalkAnswers.germinalPackages[germinalSpecies])
  await page
    .locator(
      `input[name="storageTemperature"][value="${germinalWalkAnswers.storageTemperature}"]`
    )
    .check()
  await page
    .getByRole('button', { name: text('consignment-details', 'continue') })
    .click()
}

async function identifyPreviewAnimals(page) {
  for (const identifiers of journey.preview.data.animalIdentifiers[
    liveSpecies
  ]) {
    for (const [fieldId, value] of Object.entries(identifiers)) {
      await page.locator(`#identifier-${liveSpecies}-${fieldId}`).fill(value)
    }
    await page
      .locator(`button[name="action"][value="save:${liveSpecies}"]`)
      .click()
  }
  await page
    .getByRole('button', {
      name: text('animal-identification-details', 'continue')
    })
    .click()
}

everyPageIsOnTheConvertedLayout([journeyId])

test.describe(`the ${journeyId} journey`, () => {
  test('the header shows the service name and the dashboard, templates, address book and account items', async ({
    page
  }) => {
    await page.goto(`${base}/create-notification`)

    await expect(
      page.locator('.govuk-service-navigation__service-name')
    ).toHaveText(journey.serviceName)
    await expect(page.locator('.govuk-service-navigation__item')).toHaveText(
      journey.header.menu.links.map((link) => link.text)
    )
  })

  test('the homepage card starts a new notification on the notification type page, leaving an amend begun in another journey, so live animals opens the origin page as a draft with a CHEDA reference', async ({
    page
  }) => {
    const [amendedNotification] = readHerokuOnlyData(
      'dashboard-notifications'
    ).notifications
    await page.goto(
      `${importNotification.pageOf('amend-notification').path}?reference=${amendedNotification.reference}`
    )
    await page
      .getByRole('button', {
        name: importNotification.text('amend-notification', 'confirm')
      })
      .click()
    await expect(statusTag(page)).toHaveText(
      importNotification.journey.text.notificationStatus.amend
    )

    await page.goto('/')
    await journeyCard(page, journey.homepage.title)
      .locator(`a[href^="${base}/"]`)
      .first()
      .click()

    await expectOnPage(page, 'notification-type')
    await expectHeading(page, 'notification-type')
    await expect(statusReference(page)).toHaveCount(0)
    await chooseNotificationType(page, copy, 'live-animals')
    await expectHeading(page, 'origin-of-the-import')
    await expect(statusTag(page)).toHaveText(
      journey.text.notificationStatus.draft
    )
    await expect(statusReference(page)).toHaveText(
      new RegExp(`^${typeNameOf('live-animals')} - GB\\.2026\\.\\d{7} - CHEDA$`)
    )
  })

  test('choosing live animals on the notification type page opens the origin page with a CHEDA reference', async ({
    page
  }) => {
    await page.goto(`${base}/create-notification`)

    await chooseNotificationType(page, copy, 'live-animals')

    await expectOnPage(page, 'origin-of-the-import')
    await expectHeading(page, 'origin-of-the-import')
    await expect(statusReference(page)).toHaveText(
      new RegExp(`^${typeNameOf('live-animals')} - GB\\.2026\\.\\d{7} - CHEDA$`)
    )
  })

  test('a germinal products notification goes from the origin through what are you importing, the reason for import and the consignment details to the gross weight with a CHEDP reference', async ({
    page
  }) => {
    await page.goto(`${base}/create-notification?category=germinal-products`)

    await expectHeading(page, 'origin-of-the-import')
    await answerOrigin(page, copy)
    await expectHeading(page, 'what-are-you-importing')
    await answerWhatAreYouImporting(page, copy, {
      search: commoditySearchText,
      speciesId: germinalSpecies
    })
    await expectHeading(page, 'reason-for-import')
    await answerReasonForImport(page)
    await expectHeading(page, 'consignment-details')
    await answerGerminalConsignmentDetails(page)

    await expectHeading(page, 'consignment-gross-weight')
    await expect(statusReference(page)).toHaveText(
      new RegExp(
        `^${typeNameOf('germinal-products')} - GB\\.2026\\.\\d{7} - CHEDP$`
      )
    )
  })

  test("a germinal products notification's reason for import reveals the internal market purposes, and transit's port of exit and destination country", async ({
    page
  }) => {
    await page.goto(`${base}/create-notification?category=germinal-products`)
    await answerOrigin(page, copy)
    await answerWhatAreYouImporting(page, copy, {
      search: commoditySearchText,
      speciesId: germinalSpecies
    })
    await expectHeading(page, 'reason-for-import')

    await page
      .getByRole('radio', {
        name: listedReason('Internal market').text,
        exact: true
      })
      .check()
    const purposes = page.getByRole('group', {
      name: internalMarketWords().legend
    })
    await expect(purposes).toBeVisible()
    await expect(
      purposes.getByRole('radio', { name: previewPurpose().text, exact: true })
    ).toBeVisible()
    await page
      .getByRole('radio', { name: listedReason('Transit').text, exact: true })
      .check()

    await expect(
      page.getByLabel(text('reason-for-import', 'portOfExit'), { exact: true })
    ).toBeVisible()
    await expect(
      page.getByLabel(text('reason-for-import', 'destinationCountry'), {
        exact: true
      })
    ).toBeVisible()
  })

  test('a live animals notification goes from the origin through what are you importing, with its inset, the reason for import, the consignment details and the animal identification to the additional animal details, with its hint', async ({
    page
  }) => {
    await page.goto(`${base}/create-notification?category=live-animals`)

    await answerOrigin(page, copy)
    await expectHeading(page, 'what-are-you-importing')
    await expect(
      page.getByText(text('what-are-you-importing', 'inset'))
    ).toBeVisible()
    await answerWhatAreYouImporting(page, copy, {
      search: commoditySearchText,
      speciesId: liveSpecies
    })
    await expectHeading(page, 'reason-for-import')
    await answerReasonForImport(page)
    await expectHeading(page, 'consignment-details')
    await page
      .locator(`input[name="numberOfAnimals[${liveSpecies}]"]`)
      .fill(journey.preview.data.numberOfAnimals[liveSpecies])
    await page
      .getByRole('button', { name: text('consignment-details', 'continue') })
      .click()
    await expectHeading(page, 'animal-identification-details')
    await identifyPreviewAnimals(page)

    await expectHeading(page, 'additional-animal-details')
    await expect(
      page.getByText(
        text('additional-animal-details', 'certificationPurpose').hint
      )
    ).toBeVisible()
  })
})
