const { expect } = require('@playwright/test')
const { optionText } = require('./journey')
const {
  readConversionRecord
} = require('../../../app/lib/heroku/conversion-check')

/**
 * The reference the notification status shows above a notification page's
 * heading.
 */
const statusReference = (page) =>
  page.locator('.app-notification-status__reference').first()

/**
 * The notification status tag above a notification page's heading: Draft,
 * Amend or Template.
 */
const statusTag = (page) => page.locator('.app-notification-status .govuk-tag')

/**
 * Chooses notificationType, by its option value, on the notification type
 * page and continues.
 */
async function chooseNotificationType(page, { text }, notificationType) {
  await page
    .getByLabel(
      text('notification-type', 'options').find(
        ({ value }) => value === notificationType
      ).text
    )
    .check()
  await page
    .getByRole('button', { name: text('notification-type', 'continue') })
    .click()
}

/**
 * Chooses country as the country of origin on the origin page.
 */
async function chooseCountryOfOrigin(page, { text }, country) {
  await page
    .getByRole('searchbox', {
      name: text('origin-of-the-import', 'country').searchPlaceholder
    })
    .fill(country)
  await page.getByRole('button', { name: country, exact: true }).click()
}

/**
 * Answers the origin page with the journey's sample country of origin and no
 * region of origin code, and continues.
 */
async function answerOrigin(page, { sampleAnswer, text }) {
  const regionOfOrigin = text('origin-of-the-import', 'regionOfOrigin')
  await page.waitForLoadState()
  await chooseCountryOfOrigin(page, { text }, sampleAnswer('countryOfOrigin'))
  await page
    .getByRole('radio', { name: regionOfOrigin.no, exact: true })
    .check()
  await page
    .getByRole('button', { name: text('origin-of-the-import', 'continue') })
    .click()
}

/**
 * Searches for search on the what are you importing page, chooses the species
 * speciesId and continues.
 */
async function answerWhatAreYouImporting(
  page,
  { text },
  { search, speciesId }
) {
  const commoditySearch = page.locator('#commodity-search')
  await expect(commoditySearch).toBeEnabled()
  await commoditySearch.fill(search)
  const species = page.locator(`#commodity-species-${speciesId}`)
  await species.check()
  await expect(species).toBeChecked()
  await page
    .getByRole('button', { name: text('what-are-you-importing', 'continue') })
    .click()
}

/**
 * Chooses importReason and, among the internal market purposes,
 * internalMarketPurpose on the reason for import page, and continues.
 */
async function answerReasonForImport(
  page,
  { text },
  { importReason, internalMarketPurpose }
) {
  await page
    .getByRole('radio', {
      name: optionText(text('reason-for-import', 'reasons'), importReason),
      exact: true
    })
    .check()
  await page
    .getByRole('radio', {
      name: optionText(
        text('reason-for-import', 'internalMarket').purposes,
        internalMarketPurpose
      ),
      exact: true
    })
    .check()
  await page
    .getByRole('button', { name: text('reason-for-import', 'continue') })
    .click()
}

/**
 * Fills the germinal quantity and packages of the species speciesId,
 * chooses storageTemperature on the consignment details page, and
 * continues.
 */
async function answerGerminalConsignmentDetails(
  page,
  { text },
  { speciesId, germinalQuantity, germinalPackages, storageTemperature }
) {
  await page
    .locator(`input[name="germinalQuantity[${speciesId}]"]`)
    .fill(germinalQuantity)
  await page
    .locator(`input[name="germinalPackages[${speciesId}]"]`)
    .fill(germinalPackages)
  await page
    .locator(`input[name="storageTemperature"][value="${storageTemperature}"]`)
    .check()
  await page
    .getByRole('button', { name: text('consignment-details', 'continue') })
    .click()
}

/**
 * Answers what are you importing with search and the species speciesId,
 * the reason for import with reason, and the consignment details with
 * numberOfAnimals of that species, and continues.
 */
async function continuePastConsignmentDetails(
  page,
  copy,
  { search, speciesId, numberOfAnimals, reason }
) {
  await answerWhatAreYouImporting(page, copy, { search, speciesId })
  await copy.expectHeading(page, 'reason-for-import')
  await answerReasonForImport(page, copy, reason)
  await copy.expectHeading(page, 'consignment-details')
  await page
    .locator(`input[name="numberOfAnimals[${speciesId}]"]`)
    .fill(numberOfAnimals)
  await page
    .getByRole('button', { name: copy.text('consignment-details', 'continue') })
    .click()
}

/**
 * The reason for import and internal market purpose of the journey's preview
 * data, as answerReasonForImport takes them.
 */
const previewReasonOf = (sampleAnswer) => ({
  importReason: sampleAnswer('importReason'),
  internalMarketPurpose: sampleAnswer('internalMarketPurpose')
})

/**
 * Starts a germinal products notification in the journey of copy, answers
 * the origin, what are you importing with search and the species speciesId,
 * the reason for import with reason, and the consignment details with that
 * species' quantity, packages and the storage temperature of
 * germinalAnswers, and waits on the gross weight page.
 */
async function continueGerminalProductsToGrossWeight(
  page,
  copy,
  { search, speciesId, reason, germinalAnswers }
) {
  await page.goto(`${copy.base}/create-notification?category=germinal-products`)
  await copy.expectHeading(page, 'origin-of-the-import')
  await answerOrigin(page, copy)
  await copy.expectHeading(page, 'what-are-you-importing')
  await answerWhatAreYouImporting(page, copy, { search, speciesId })
  await copy.expectHeading(page, 'reason-for-import')
  await answerReasonForImport(page, copy, reason)
  await copy.expectHeading(page, 'consignment-details')
  await answerGerminalConsignmentDetails(page, copy, {
    speciesId,
    germinalQuantity: germinalAnswers.germinalQuantity[speciesId],
    germinalPackages: germinalAnswers.germinalPackages[speciesId],
    storageTemperature: germinalAnswers.storageTemperature
  })
  await copy.expectHeading(page, 'consignment-gross-weight')
}

/**
 * Fills each set of identifiers, by field id, as an animal of the species
 * speciesId on the animal identification page, saving each with the
 * species' save button when there are several sets, and continues.
 */
async function identifyAnimals(page, { text }, { speciesId, identifierSets }) {
  const savesEachAnimal = identifierSets.length > 1
  for (const identifiers of identifierSets) {
    for (const [fieldId, value] of Object.entries(identifiers)) {
      await page.locator(`#identifier-${speciesId}-${fieldId}`).fill(value)
    }
    if (savesEachAnimal) {
      await page
        .locator(`button[name="action"][value="save:${speciesId}"]`)
        .click()
    }
  }
  await page
    .getByRole('button', {
      name: text('animal-identification-details', 'continue')
    })
    .click()
}

/**
 * The answers of the walk of the conversion check's pair pairId that starts
 * a notification of notificationType.
 */
const notificationTypeWalkAnswersOf = (pairId, notificationType) =>
  readConversionRecord()
    .pairs.find(({ id }) => id === pairId)
    .walks.find(({ convertedStart }) =>
      convertedStart.endsWith(`?category=${notificationType}`)
    ).answers

/**
 * Names the template on the create template page and continues.
 */
async function nameTemplate(page, { text }, name) {
  await page.getByRole('textbox').fill(name)
  await page
    .getByRole('button', { name: text('create-template', 'saveAndContinue') })
    .click()
}

module.exports = {
  statusReference,
  statusTag,
  chooseNotificationType,
  nameTemplate,
  chooseCountryOfOrigin,
  answerOrigin,
  answerWhatAreYouImporting,
  answerReasonForImport,
  answerGerminalConsignmentDetails,
  continuePastConsignmentDetails,
  continueGerminalProductsToGrossWeight,
  identifyAnimals,
  notificationTypeWalkAnswersOf,
  previewReasonOf
}
