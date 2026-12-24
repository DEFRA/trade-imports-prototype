const { test, expect } = require('@playwright/test')
const { copyOf, optionText } = require('./helpers/journey')
const { journeyCard } = require('./helpers/journey-card')
const {
  everyPageIsOnTheConvertedLayout
} = require('./helpers/converted-layout')
const {
  answerOrigin,
  chooseNotificationType,
  continueGerminalProductsToGrossWeight,
  continuePastConsignmentDetails,
  identifyAnimals,
  notificationTypeWalkAnswersOf,
  previewReasonOf,
  statusReference
} = require('./helpers/notification-pages')

const journeyId = 'germinal-products-research-round-1'
const copy = copyOf(journeyId)
const {
  base,
  expectHeading,
  expectOnPage,
  journey,
  pageOf,
  sampleAnswer,
  text
} = copy

const germinalWalkAnswers = notificationTypeWalkAnswersOf(
  journeyId,
  'germinal-products'
)
const [germinalSpecies] = Object.keys(germinalWalkAnswers.germinalQuantity)

const liveWalkAnswers = notificationTypeWalkAnswersOf(journeyId, 'live-animals')
const [liveSpecies] = Object.keys(liveWalkAnswers.numberOfAnimals)

const previewReason = previewReasonOf(sampleAnswer)

const chedpReference = new RegExp(
  `^${journey.text.notificationTypeNames['germinal-products']} - GB\\.2026\\.\\d{7} - CHEDP$`
)

async function continueGerminalProductsToAdditionalAnimalDetails(page) {
  await continueGerminalProductsToGrossWeight(page, copy, {
    search: germinalWalkAnswers.commoditySearch,
    speciesId: germinalSpecies,
    reason: previewReason,
    germinalAnswers: germinalWalkAnswers
  })
  await page
    .locator('input[name="grossWeight"]')
    .fill(germinalWalkAnswers.grossWeight)
  await page
    .getByRole('button', { name: text('consignment-gross-weight', 'continue') })
    .click()
  await expectHeading(page, 'additional-animal-details')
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

  test('the homepage card opens the notification type page with no reference, and germinal products opens the origin page with a CHEDP reference', async ({
    page
  }) => {
    await page.goto('/')
    await journeyCard(page, journey.homepage.title)
      .locator(`a[href^="${base}/"]`)
      .first()
      .click()

    await expectOnPage(page, 'notification-type')
    await expectHeading(page, 'notification-type')
    await expect(statusReference(page)).toHaveCount(0)
    await chooseNotificationType(page, copy, 'germinal-products')

    await expectOnPage(page, 'origin-of-the-import')
    await expectHeading(page, 'origin-of-the-import')
    await expect(statusReference(page)).toHaveText(chedpReference)
  })

  test('a germinal products notification goes from the origin through what are you importing, the reason for import, the consignment details and the gross weight to the additional animal details, with a CHEDP reference', async ({
    page
  }) => {
    await continueGerminalProductsToAdditionalAnimalDetails(page)

    await expectOnPage(page, 'additional-animal-details')
    await expect(statusReference(page)).toHaveText(chedpReference)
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
    await continuePastConsignmentDetails(page, copy, {
      search: liveWalkAnswers.commoditySearch,
      speciesId: liveSpecies,
      numberOfAnimals: liveWalkAnswers.numberOfAnimals[liveSpecies],
      reason: previewReason
    })
    await expectHeading(page, 'animal-identification-details')
    await identifyAnimals(page, copy, {
      speciesId: liveSpecies,
      identifierSets: [liveWalkAnswers.identifiers[liveSpecies]]
    })

    await expectHeading(page, 'additional-animal-details')
    await expect(
      page.getByText(
        text('additional-animal-details', 'certificationPurpose').hint
      )
    ).toBeVisible()
  })

  test('continuing a germinal products notification from the additional animal details opens the arrival details address the journey declares', async ({
    page
  }) => {
    const words = pageOf('additional-animal-details').content.text
    const [{ goto: arrivalDetailsAddress }] = pageOf(
      'additional-animal-details'
    ).next
    await continueGerminalProductsToAdditionalAnimalDetails(page)

    await page
      .getByRole('radio', {
        name: optionText(
          words.certificationPurpose.options,
          sampleAnswer('certificationPurpose')
        ),
        exact: true
      })
      .check()
    await page.getByRole('button', { name: words.continue }).click()

    await expect(page).toHaveURL(arrivalDetailsAddress)
  })
})
