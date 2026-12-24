const { expect } = require('@playwright/test')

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
  answerWhatAreYouImporting
}
