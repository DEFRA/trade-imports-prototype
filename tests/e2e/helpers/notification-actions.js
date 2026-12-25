const { expect } = require('@playwright/test')

const statusLine = (page) => page.locator('.app-notification-status')

/**
 * Gives every dashboard notification card on the page.
 * @param {import('@playwright/test').Page} page
 * @returns {import('@playwright/test').Locator}
 */
const notificationCards = (page) =>
  page.locator('.app-notification-dashboard-notification-card')

/**
 * Gives the first dashboard notification card on the page.
 * @param {import('@playwright/test').Page} page
 * @returns {import('@playwright/test').Locator}
 */
const firstNotificationCard = (page) => notificationCards(page).first()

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
  const reference = await firstNotificationCard(page).locator('h3').innerText()
  await page.goto(
    `${pageOf('review-notification').path}?${new URLSearchParams({ reference })}`
  )
  const review = pageOf('review-notification')
  const actionLink = review.links.find(({ goto }) => goto === actionPageId)
  await page
    .getByRole('button', { name: review.content.text.recordHeader.actionsMenu })
    .click()
  await page.getByRole('button', { name: actionLink.text, exact: true }).click()
  return reference
}

async function startAmendOnTheJourney(page, copy) {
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
  return reference
}

/**
 * Gives the Cancel amend link on the status line of the page.
 * @param {import('@playwright/test').Page} page
 * @param {object} copy The journey copy `copyOf` gives.
 * @returns {import('@playwright/test').Locator}
 */
const cancelAmendLink = (page, copy) =>
  statusLine(page).getByRole('link', {
    name: copy.journey.text.notificationStatus.cancelAmend
  })

async function expectReadOnlyReview(page, copy, reference) {
  await copy.expectOnPage(
    page,
    'review-notification',
    new URLSearchParams({ reference }).toString()
  )
  await expect(
    page.getByRole('button', {
      name: copy.text('review-notification', 'recordHeader').actionsMenu
    })
  ).toBeVisible()
}

/**
 * Confirms the amend of the journey's first live animals dashboard
 * notification on the journey's own amend page, and expects its review in
 * amend mode: the Amend status with its Cancel amend action, which opens the
 * cancel amend dialog.
 * @param {import('@playwright/test').Page} page
 * @param {object} copy The journey copy `copyOf` gives.
 * @returns {Promise<string>} The reference of the amended notification.
 */
async function confirmAmendOnTheJourney(page, copy) {
  const reference = await startAmendOnTheJourney(page, copy)
  await expect(cancelAmendLink(page, copy)).toHaveAttribute(
    'href',
    copy.pageOf('cancel-amend').path
  )
  return reference
}

/**
 * Confirms the amend of the journey's first live animals dashboard
 * notification on the journey's own amend page, and expects its review in
 * amend mode: the Amend status with its Cancel amend action, which opens the
 * cancel amend page with the review as its return.
 * @param {import('@playwright/test').Page} page
 * @param {object} copy The journey copy `copyOf` gives.
 * @returns {Promise<string>} The reference of the amended notification.
 */
async function confirmAmendWithACancelAmendPage(page, copy) {
  const reference = await startAmendOnTheJourney(page, copy)
  await expect(cancelAmendLink(page, copy)).toHaveAttribute(
    'href',
    `${copy.pageOf('cancel-amend').path}?${new URLSearchParams({ return: copy.pageOf('review-notification').path })}`
  )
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
  await cancelAmendLink(page, copy).click()
  const dialog = page.getByRole('dialog', {
    name: statusWords.cancelAmendDialog.heading
  })
  await expect(dialog).toBeVisible()
  await dialog
    .getByRole('link', { name: statusWords.cancelAmendDialog.confirm })
    .click()
  await expectReadOnlyReview(page, copy, reference)
}

/**
 * Presses Cancel amend on the status line of the amend's review, confirms it
 * on the cancel amend page, and expects the read-only review of the
 * notification, with its record actions.
 * @param {import('@playwright/test').Page} page
 * @param {object} copy The journey copy `copyOf` gives.
 * @param {string} reference The reference of the amended notification.
 */
async function cancelAmendOnItsOwnPage(page, copy, reference) {
  await cancelAmendLink(page, copy).click()
  await copy.expectHeading(page, 'cancel-amend')
  await page
    .getByRole('button', { name: copy.text('cancel-amend', 'confirm') })
    .click()
  await expectReadOnlyReview(page, copy, reference)
}

module.exports = {
  cancelAmendLink,
  cancelAmendOnItsOwnPage,
  cancelAmendOnTheJourney,
  confirmAmendOnTheJourney,
  confirmAmendWithACancelAmendPage,
  firstNotificationCard,
  notificationCards,
  pressReviewActionFor
}
