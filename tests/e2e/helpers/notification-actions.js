const { expect } = require('@playwright/test')

const statusLine = (page) => page.locator('.app-notification-status')

/**
 * Opens the review of the journey's first live animals dashboard notification
 * and presses the action that opens the action page, under the words the
 * journey review page links give it.
 * @param {import('@playwright/test').Page} page
 * @param {object} copy The journey copy `copyOf` gives.
 * @param {string} actionPageId The page the pressed action opens.
 * @returns {Promise<string>} The reference of the reviewed notification.
 */
async function pressReviewActionFor(page, copy, actionPageId) {
  const { base, pageOf } = copy
  await page.goto(`${base}/live-animals`)
  const reference = await page
    .locator('.app-notification-dashboard-notification-card h3')
    .first()
    .innerText()
  await page.goto(
    `${pageOf('review-notification').path}?reference=${reference}`
  )
  const review = pageOf('review-notification')
  const actionLink = review.links.find(({ goto }) => goto === actionPageId)
  await page
    .getByRole('button', { name: review.content.text.recordHeader.actionsMenu })
    .click()
  await page.getByRole('button', { name: actionLink.text, exact: true }).click()
  return reference
}

/**
 * Confirms the amend of the journey's first live animals dashboard
 * notification on the journey's own amend page, and expects its review in
 * amend mode: the Amend status with its Cancel amend action.
 * @param {import('@playwright/test').Page} page
 * @param {object} copy The journey copy `copyOf` gives.
 * @returns {Promise<string>} The reference of the amended notification.
 */
async function confirmAmendOnTheJourney(page, copy) {
  const statusWords = copy.journey.text.notificationStatus
  const reference = await pressReviewActionFor(page, copy, 'amend-notification')
  await copy.expectHeading(page, 'amend-notification')
  await page
    .getByRole('button', { name: copy.text('amend-notification', 'confirm') })
    .click()
  await copy.expectOnPage(page, 'review-notification')
  await expect(page.locator('.app-review-card')).not.toHaveCount(0)
  await expect(statusLine(page).locator('.govuk-tag')).toHaveText(
    statusWords.amend
  )
  await expect(
    statusLine(page).getByRole('link', { name: statusWords.cancelAmend })
  ).toHaveAttribute('href', copy.pageOf('cancel-amend').path)
  return reference
}

/**
 * Presses Cancel amend on the status line of the amend's review, confirms it
 * in its dialog, and expects the read-only review of the notification, with
 * its record actions.
 * @param {import('@playwright/test').Page} page
 * @param {object} copy The journey copy `copyOf` gives.
 * @param {string} reference The reference of the amended notification.
 */
async function cancelAmendOnTheJourney(page, copy, reference) {
  const statusWords = copy.journey.text.notificationStatus
  await page.waitForLoadState()
  await statusLine(page)
    .getByRole('link', { name: statusWords.cancelAmend })
    .click()
  const dialog = page.getByRole('dialog', {
    name: statusWords.cancelAmendDialog.heading
  })
  await expect(dialog).toBeVisible()
  await dialog
    .getByRole('link', { name: statusWords.cancelAmendDialog.confirm })
    .click()
  await copy.expectOnPage(page, 'review-notification', `reference=${reference}`)
  await expect(
    page.getByRole('button', {
      name: copy.text('review-notification', 'recordHeader').actionsMenu
    })
  ).toBeVisible()
}

module.exports = {
  cancelAmendOnTheJourney,
  confirmAmendOnTheJourney,
  pressReviewActionFor
}
