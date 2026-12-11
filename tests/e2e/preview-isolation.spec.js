const { test, expect } = require('@playwright/test')
const { copyOf } = require('./helpers/journey')
const { previewMarker } = require('../../app/lib/preview-store')

const journeyId = 'apply-juggling-licence'
const copy = copyOf(journeyId)
const {
  base,
  answerBox,
  changeLink,
  fillAnswer,
  pageOf,
  rowKey,
  sampleAnswer,
  submit
} = copy

test.describe('a preview link', () => {
  test("opens a Change page with the sample answer, returns to the previewed summary, and leaves the visitor's years-juggling answer at 7", async ({
    page
  }) => {
    await page.goto(`${base}/years-juggling`)
    await fillAnswer(page, 'years-juggling', '7')
    await submit(page, 'years-juggling')

    await page.goto(`${base}/check-your-answers?preview=1`)
    await changeLink(page, 'check-your-answers', 'years-juggling').click()
    await expect(answerBox(page, 'years-juggling')).toHaveValue(
      sampleAnswer('yearsJuggling')
    )
    await fillAnswer(page, 'years-juggling', '99')
    await submit(page, 'years-juggling')

    const marker = previewMarker()
    const returned = new URL(page.url())
    expect(returned.pathname).toBe(pageOf('check-your-answers').path)
    expect(returned.searchParams.get(marker.name)).toBe(marker.value)
    await expect(
      page
        .locator('.govuk-summary-list__row')
        .filter({ hasText: rowKey('check-your-answers', 'years-juggling') })
    ).toContainText('99')

    await page.goto(`${base}/years-juggling`)

    await expect(answerBox(page, 'years-juggling')).toHaveValue('7')
  })
})
