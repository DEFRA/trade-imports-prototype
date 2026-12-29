const { test, expect } = require('@playwright/test')
const fs = require('node:fs')
const path = require('node:path')
const { copyOf, hasJourney } = require('./helpers/journey')
const {
  POSTCODE_WITH_ADDRESSES,
  ADDRESSES_AT_POSTCODE,
  POSTCODE_WITHOUT_ADDRESSES
} = require('./helpers/postcode-lookup')
const {
  POSTCODE_DIR
} = require('../../app/lib/postcode-lookup/lookup-postcode')
const {
  normalisePostcode,
  outwardCodeOf
} = require('../../app/lib/postcode-lookup/postcode')

const pageId = 'postcode-lookup'

const committedAddressesAt = (postcode) => {
  const normalised = normalisePostcode(postcode)
  const outwardFile = path.join(
    POSTCODE_DIR,
    `${outwardCodeOf(normalised)}.json`
  )
  return fs.existsSync(outwardFile)
    ? (JSON.parse(fs.readFileSync(outwardFile, 'utf8'))[normalised] ?? [])
    : []
}

for (const journeyId of ['heroku-pages', 'first-notification-as-built']) {
  const present = hasJourney(journeyId)
  const { base, expectHeading, text } = present ? copyOf(journeyId) : {}

  const lookUp = async (page, postcode) => {
    await page.goto(`${base}/${pageId}`)
    await page.getByLabel(text(pageId, 'postcodeLabel')).fill(postcode)
    await page.getByRole('button', { name: text(pageId, 'button') }).click()
  }

  test.describe(`the ${journeyId} postcode lookup`, () => {
    test.skip(!present, `the ${journeyId} journey has been removed`)

    test('the page has its heading and loads none of Heroku’s scripts', async ({
      page
    }) => {
      await page.goto(`${base}/${pageId}`)

      await expectHeading(page, pageId)
      await expect(
        page.locator('script[src*="javascripts/heroku"]')
      ).toHaveCount(0)
    })

    test(`lists the known addresses at ${POSTCODE_WITH_ADDRESSES} under the results heading and count`, async ({
      page
    }) => {
      await lookUp(page, POSTCODE_WITH_ADDRESSES)

      await expect(
        page.getByRole('heading', { name: text(pageId, 'resultsHeading') })
      ).toBeVisible()
      await expect(
        page.getByText(
          text(pageId, 'addressesFoundMany')
            .replace('{count}', ADDRESSES_AT_POSTCODE.length)
            .replace('{postcode}', POSTCODE_WITH_ADDRESSES)
        )
      ).toBeVisible()
      await expect(
        page.getByTestId('postcode-addresses').getByRole('listitem')
      ).toHaveText(
        ADDRESSES_AT_POSTCODE.map(
          (address) => `${address}, ${POSTCODE_WITH_ADDRESSES}`
        )
      )
    })

    test('a full postcode with no addresses shows the no-results heading and advice', async ({
      page
    }) => {
      expect(committedAddressesAt(POSTCODE_WITHOUT_ADDRESSES)).toEqual([])

      await lookUp(page, POSTCODE_WITHOUT_ADDRESSES)

      await expect(
        page.getByRole('heading', {
          name: `${text(pageId, 'noResultsHeading')} ${POSTCODE_WITHOUT_ADDRESSES}`
        })
      ).toBeVisible()
      await expect(
        page.getByText(text(pageId, 'noResultsAdvice'))
      ).toBeVisible()
    })

    test('no postcode shows the missing error in the summary and on the field', async ({
      page
    }) => {
      await lookUp(page, '')

      await expect(page.locator('.govuk-error-summary')).toContainText(
        text(pageId, 'missingError')
      )
      await expect(page.locator('#postcode-error')).toContainText(
        text(pageId, 'missingError')
      )
    })

    test('a part postcode shows the invalid error and keeps what was typed', async ({
      page
    }) => {
      await lookUp(page, 'BB4')

      await expect(page.locator('.govuk-error-summary')).toContainText(
        text(pageId, 'invalidError')
      )
      await expect(page.getByLabel(text(pageId, 'postcodeLabel'))).toHaveValue(
        'BB4'
      )
    })
  })
}
