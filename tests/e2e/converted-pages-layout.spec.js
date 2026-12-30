const { test, expect } = require('@playwright/test')
const { copyOf, hasJourney } = require('./helpers/journey')
const { boxOf } = require('./helpers/layout')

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
})
