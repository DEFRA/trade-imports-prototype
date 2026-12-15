const { test, expect } = require('@playwright/test')
const {
  overlayOf,
  signInToOverlay,
  addExamples,
  notificationWhereRealPageRenders,
  realPageCopy,
  continueButton,
  collapsedTextOf
} = require('./support')
const { addNewPage, removeOwnPages } = require('./taken-pages')

const SET_ID = 'high-risk-plants'

test.describe('a new page after a real plants page', () => {
  let overlay
  let notificationPath

  test.beforeEach(async ({ page }) => {
    overlay = overlayOf(SET_ID)
    await signInToOverlay(page, overlay)
    await addExamples(page, overlay)
    notificationPath = await notificationWhereRealPageRenders(
      page,
      overlay,
      'arrival-status'
    )
    addNewPage({
      setId: SET_ID,
      id: 'extra-question',
      after: 'arrival-status',
      heading: 'An extra question',
      field: 'extraQuestion',
      options: ['first', 'second']
    })
  })

  test.afterEach(() => removeOwnPages(SET_ID))

  test('lists the new page after the real page on the real journey tools page', async ({
    page
  }) => {
    await page.goto(`/tools/real-journeys/${overlay.id}`)

    await expect(page.locator('#new-pages')).toContainText(
      'extra-question, after arrival-status'
    )
  })

  test('sends the participant to the new page, then to the page the real page named', async ({
    page
  }) => {
    await page.goto(`${notificationPath}/arrival-status`)
    await page.locator('input[value="not-yet-arrived"]').check()
    await continueButton(page).click()

    await expect(page).toHaveURL(`${notificationPath}/extra-question`)
    await expect(page.locator('h1').first()).toHaveText('An extra question')
    const real = await realPageCopy(
      page,
      overlay,
      `${notificationPath}/arrival-details`
    )
    await expect(page.locator('.govuk-header')).toHaveText(
      await collapsedTextOf(real.locator('.govuk-header'))
    )
    await page.locator('input[value="first"]').check()
    await continueButton(page).click()

    await expect(page).toHaveURL(
      new RegExp(`${notificationPath}/arrival-details(\\?.*)?$`)
    )
  })

  test('sends the participant through two chained new pages, then to the page the real page named', async ({
    page
  }) => {
    addNewPage({
      setId: SET_ID,
      id: 'second-extra-question',
      after: 'extra-question',
      heading: 'A second extra question',
      field: 'secondExtraQuestion',
      options: ['third', 'fourth']
    })
    const real = await realPageCopy(
      page,
      overlay,
      `${notificationPath}/arrival-details`
    )
    const realHeader = await collapsedTextOf(real.locator('.govuk-header'))

    await page.goto(`${notificationPath}/arrival-status`)
    await page.locator('input[value="not-yet-arrived"]').check()
    await continueButton(page).click()

    await expect(page).toHaveURL(`${notificationPath}/extra-question`)
    await expect(page.locator('.govuk-header')).toHaveText(realHeader)
    await page.locator('input[value="first"]').check()
    await continueButton(page).click()

    await expect(page).toHaveURL(`${notificationPath}/second-extra-question`)
    await expect(page.locator('h1').first()).toHaveText(
      'A second extra question'
    )
    await expect(page.locator('.govuk-header')).toHaveText(realHeader)
    await page.locator('input[value="third"]').check()
    await continueButton(page).click()

    await expect(page).toHaveURL(
      new RegExp(`${notificationPath}/arrival-details(\\?.*)?$`)
    )
  })
})
