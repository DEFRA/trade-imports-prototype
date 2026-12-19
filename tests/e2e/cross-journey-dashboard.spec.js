const { test, expect } = require('@playwright/test')
const { copyOf, hasJourney } = require('./helpers/journey')
const { exampleParameter } = require('./helpers/heroku')

const journeyId = 'cross-journey-dashboard'
const present = hasJourney(journeyId)
const { base, expectHeading, text } = present ? copyOf(journeyId) : {}

test.describe('cross-journey dashboard', () => {
  test.skip(!present, `the ${journeyId} journey has been removed`)

  test('the base path shows the cross-type home with the page file heading', async ({
    page
  }) => {
    await page.goto(base)

    await expectHeading(page, 'home')
    await expect(page).toHaveURL(base)
    await expect(
      page.locator(`main a[href="${base}/live-animals"]`).first()
    ).toBeVisible()
  })

  test('live-animals shows the dashboard headed with its import type', async ({
    page
  }) => {
    await page.goto(`${base}/live-animals`)

    await expect(page.getByRole('heading', { level: 1 })).toHaveText(
      'Live animals' // copy-ok
    )
  })

  test('germinal-products shows the dashboard headed with its import type', async ({
    page
  }) => {
    await page.goto(`${base}/germinal-products`)

    await expect(page.getByRole('heading', { level: 1 })).toHaveText(
      'Germinal products' // copy-ok
    )
  })

  for (const pageId of ['actions', 'changes', 'inspection', 'templates']) {
    test(`${pageId} shows its heading from the page file`, async ({ page }) => {
      await page.goto(`${base}/${pageId}`)

      await expectHeading(page, pageId)
    })
  }

  test('creating a template opens its name page with the page file heading', async ({
    page
  }) => {
    await page.goto(`${base}/templates/create`)

    await expectHeading(page, 'create-template')
    await expect(page.locator('main')).toContainText(
      text('create-template', 'caption')
    )
  })

  test('viewing a template opens its page with the page file caption and a link to delete it', async ({
    page
  }) => {
    await page.goto(`${base}/templates/${exampleParameter('templateId')}`)

    await expect(page.locator('main')).toContainText(
      text('view-template', 'caption')
    )
    await expect(
      page.getByRole('button', { name: text('view-template', 'delete') })
    ).toHaveAttribute('href', new RegExp(`${base}/templates/.+/delete$`))
  })

  test('deleting a template asks for confirmation under the page file heading', async ({
    page
  }) => {
    await page.goto(
      `${base}/templates/${exampleParameter('templateId')}/delete`
    )

    await expectHeading(page, 'delete-template')
    await expect(page.locator('main')).toContainText(
      text('delete-template', 'confirmText')
    )
  })

  test('discarding a template draft opens its page without a draft to discard', async ({
    page
  }) => {
    await page.goto(`${base}/templates/discard`)

    await expect(page).toHaveURL(`${base}/templates`)
  })

  test('following the live animals card from the home opens that dashboard', async ({
    page
  }) => {
    await page.goto(base)
    await page.locator(`main a[href="${base}/live-animals"]`).first().click()

    await expect(page).toHaveURL(`${base}/live-animals`)
  })
})
