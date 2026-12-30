const { test, expect } = require('@playwright/test')
const { copyOf, hasJourney } = require('./helpers/journey')
const {
  MOBILE_VIEWPORT,
  boxOf,
  expectNoSidewaysScroll
} = require('./helpers/layout')

const journeyId = 'import-notification'
const present = hasJourney(journeyId)
const { base } = present ? copyOf(journeyId) : {}

test.describe('the converted notification pages laid out', () => {
  test.skip(!present, `the ${journeyId} journey has been removed`)

  test('the species heading in a commodity review card lines up with the rows under it', async ({
    page
  }) => {
    await page.goto(`${base}/review-notification?preview=1`)
    const group = page.locator('.app-review-card__group').first()

    const heading = await boxOf(
      group.locator('.app-review-card__group-heading')
    )
    const firstKey = await boxOf(group.locator('.app-review-card__key'))
    expect(heading.x).toBe(firstKey.x)
  })

  test('the selected transporter Remove action is coloured like its Change link', async ({
    page
  }) => {
    await page.goto(`${base}/transporter?preview=1`)
    const actions = page.locator('.app-transporter-page__selected-actions')

    const colourOf = (locator) =>
      locator.evaluate((element) => getComputedStyle(element).color)
    expect(
      await colourOf(actions.locator('.app-transporter-page__selected-remove'))
    ).toBe(await colourOf(actions.locator('a.govuk-link')))
  })

  test('the permanent address preview shows a card for each animal, with space between the heading, the warning and the guidance', async ({
    page
  }) => {
    await page.goto(`${base}/permanent-address-animals?preview=1`)

    await expect(
      page.locator('.app-permanent-address-animal-card')
    ).toHaveCount(2)
    const heading = await boxOf(
      page.locator('.app-permanent-address-animals-page__heading')
    )
    const warning = await boxOf(
      page.locator('.app-permanent-address-animals-page__warning')
    )
    const guidance = await boxOf(
      page.locator('.app-permanent-address-animals-page__guidance')
    )
    const question = await boxOf(
      page.locator('.app-permanent-address-animals-page__question')
    )
    expect(warning.y - (heading.y + heading.height)).toBeGreaterThanOrEqual(30)
    expect(question.y - (guidance.y + guidance.height)).toBeGreaterThanOrEqual(
      30
    )
  })

  for (const { pageId, prefix } of [
    { pageId: 'consignment-details', prefix: 'app-consignment-details-page' },
    {
      pageId: 'animal-identification-details',
      prefix: 'app-animal-identification-page'
    }
  ]) {
    test(`the selected commodities table on ${pageId} lines each heading up with its column`, async ({
      page
    }) => {
      await page.goto(`${base}/${pageId}?preview=1`)
      const leftsOf = (row) =>
        row
          .locator(':scope > div')
          .evaluateAll((cells) =>
            cells.map((cell) => Math.round(cell.getBoundingClientRect().left))
          )
      const rows = page.locator(`.${prefix}__summary-row`)

      expect(await leftsOf(rows.nth(1))).toEqual(await leftsOf(rows.first()))
    })
  }

  for (const address of [
    'transporter-add',
    'transporter-add-private',
    'transporter-add-commercial',
    'find-address?section=consignee',
    'find-address-select?section=consignee'
  ]) {
    test(`${address} shows the notification's status above its heading`, async ({
      page
    }) => {
      await page.goto(
        `${base}/${address}${address.includes('?') ? '&' : '?'}preview=1`
      )

      await expect(page.locator('.app-notification-status')).toBeVisible()
    })
  }

  test('the template name box sits below its heading with space between', async ({
    page
  }) => {
    await page.goto(`${base}/create-template?preview=1`)

    const heading = await boxOf(page.locator('#template-name-heading'))
    const input = await boxOf(page.locator('#template-name'))
    expect(input.y - (heading.y + heading.height)).toBeGreaterThanOrEqual(30)
  })
})

test.describe('the converted contact address page laid out', () => {
  const contactJourneyId = 'live-animals-research-round-1'
  test.skip(
    !hasJourney(contactJourneyId),
    `the ${contactJourneyId} journey has been removed`
  )

  test('the contact address heading is drawn like the roles and addresses heading', async ({
    page
  }) => {
    const { base: contactBase } = copyOf(contactJourneyId)
    const headingStyleOn = async (pageId) => {
      await page.goto(`${contactBase}/${pageId}?preview=1`)
      return page.getByRole('heading', { level: 1 }).evaluate((heading) => {
        const style = getComputedStyle(heading)
        return {
          weight: style.fontWeight,
          smoothing: style.webkitFontSmoothing
        }
      })
    }

    expect(await headingStyleOn('contact-address-for-consignment')).toEqual(
      await headingStyleOn('roles-and-addresses')
    )
  })
})

test.describe('the converted pages on a mobile', () => {
  test.use({ viewport: MOBILE_VIEWPORT })

  const pages = [
    ['first-notification-as-built', 'address-book'],
    ['germinal-products-research-round-1', 'notification-hub'],
    ['germinal-products-research-round-1', 'view-template'],
    ['heroku-intro', 'check-notification-type-marketing-standards'],
    ['live-animals-research-round-1', 'contact-address-for-consignment'],
    ['cross-journey-dashboard', 'review-notification'],
    ['cross-journey-dashboard', 'consignment-details']
  ]

  for (const [pageJourneyId, pageId] of pages) {
    test(`the ${pageId} page in ${pageJourneyId} does not scroll sideways`, async ({
      page
    }) => {
      test.skip(
        !hasJourney(pageJourneyId),
        `the ${pageJourneyId} journey has been removed`
      )
      await page.goto(`${copyOf(pageJourneyId).base}/${pageId}?preview=1`)

      await expectNoSidewaysScroll(page)
    })
  }
})
