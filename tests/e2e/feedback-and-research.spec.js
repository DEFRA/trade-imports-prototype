const { test, expect } = require('@playwright/test')
const { copyOf } = require('./helpers/journey')

const copy = copyOf('trade-imports-example')
const { base, journeyFeedbackUrl, journeyResearchLinks, researchLocator } = copy

const pagesToCheck = ['start', 'hub']

test.describe('the feedback and research links', () => {
  for (const pageId of pagesToCheck) {
    test(`the ${pageId} page links to the journey's feedback survey`, async ({
      page
    }) => {
      await page.goto(`${base}/${pageId}`)

      await expect(
        page
          .locator('.govuk-phase-banner')
          .getByRole('link', { name: 'give your feedback (opens in new tab)' })
      ).toHaveAttribute('href', journeyFeedbackUrl())
    })

    test(`the ${pageId} page lists every journey-wide research link in the footer`, async ({
      page
    }) => {
      await page.goto(`${base}/${pageId}`)

      for (const entry of journeyResearchLinks()) {
        await expect(researchLocator(page, entry)).toHaveAttribute(
          'href',
          entry.href
        )
      }
    })
  }
})

test.describe('the browser titles', () => {
  test('the start page, titled with the service name, names it once', async ({
    page
  }) => {
    await page.goto(`${base}/start?preview=1`)

    await expect(page).toHaveTitle(`${copy.serviceName('start')} - GOV.UK`)
  })

  test('the research brief ends with the service name and GOV.UK', async ({
    page
  }) => {
    await page.goto(`${base}/plain`)

    await expect(page).toHaveTitle(
      new RegExp(` - ${copy.journey.serviceName} - GOV\\.UK$`)
    )
  })
})
