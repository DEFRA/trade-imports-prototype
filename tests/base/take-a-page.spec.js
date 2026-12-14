const { test, expect } = require('@playwright/test')
const {
  overlayOf,
  signInToOverlay,
  addExamples,
  notificationWhereRealPageRenders,
  readFormOf,
  realPageCopy,
  collapsedTextOf
} = require('./support')
const { takePage, removeOwnPages } = require('./taken-pages')

const SETS = [
  {
    setId: 'high-risk-plants',
    pageId: 'arrival-status',
    slug: 'arrival-status'
  },
  { setId: 'germinal-products', pageId: 'import-reason', slug: 'import-reason' }
]

const DESIGNER_HEADING = 'A heading the designer chose'

const chromeOf = (page) =>
  Promise.all([
    collapsedTextOf(page.locator('.govuk-header, header')),
    collapsedTextOf(page.locator('.govuk-phase-banner')),
    collapsedTextOf(page.locator('.govuk-footer')),
    page
      .locator('link[rel=stylesheet]')
      .evaluateAll((links) => links.map((link) => link.getAttribute('href'))),
    page.locator('.govuk-back-link').getAttribute('href')
  ])

for (const { setId, pageId, slug } of SETS) {
  test.describe(`taking a ${setId} page`, () => {
    let overlay
    let notificationPath

    test.beforeEach(async ({ page }) => {
      overlay = overlayOf(setId)
      await signInToOverlay(page, overlay)
      await addExamples(page, overlay)
      notificationPath = await notificationWhereRealPageRenders(
        page,
        overlay,
        slug
      )
      const { form, page: row } = await readFormOf(page, overlay, pageId)
      takePage({ setId, form, page: row, heading: DESIGNER_HEADING })
    })

    test.afterEach(() => removeOwnPages(setId))

    test('shows the designer heading in the real header, phase banner, footer, stylesheets and Back link', async ({
      page
    }) => {
      await page.goto(`${notificationPath}/${slug}`)

      await expect(page.locator('h1').first()).toHaveText(DESIGNER_HEADING)
      const real = await realPageCopy(
        page,
        overlay,
        `${notificationPath}/${slug}`
      )
      expect(await chromeOf(page)).toEqual(await chromeOf(real))
    })

    test('lists the page as taken on the real journey tools page', async ({
      page
    }) => {
      await page.goto(`/tools/real-journeys/${overlay.id}`)

      await expect(page.locator('#taken-pages')).toContainText(pageId)
      await expect(page.locator(`#screen-${pageId}`)).toContainText('Taken')
    })

    test('shows the real heading again once the page is let go', async ({
      page
    }) => {
      removeOwnPages(setId)

      await page.goto(`${notificationPath}/${slug}`)

      const real = await realPageCopy(
        page,
        overlay,
        `${notificationPath}/${slug}`
      )
      await expect(page.locator('h1').first()).toHaveText(
        await real.locator('h1').first().innerText()
      )
    })
  })
}
