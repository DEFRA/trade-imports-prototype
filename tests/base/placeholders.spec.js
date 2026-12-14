const { test, expect } = require('@playwright/test')
const {
  overlayOf,
  signInToOverlay,
  addExamples,
  realGet,
  realPageCopy,
  continueButton,
  notificationWhereRealPageRenders,
  readFormOf
} = require('./support')
const { takePage, removeOwnPages } = require('./taken-pages')

const SET_ID = 'high-risk-plants'
const PLACEHOLDER = 'PLACEHOLDER-VALUE'

const mandatory = ({ name, controls }) => ({
  name,
  mandatory: true,
  gateRead: false,
  controls
})

const checkAnswerRowsOf = async (page, overlay, requestPath) => {
  const copy = await realPageCopy(page, overlay, requestPath)
  return copy
    .locator('.govuk-summary-list__row')
    .evaluateAll((rows) =>
      rows.map((row) => [
        row.querySelector('.govuk-summary-list__key')?.textContent.trim(),
        row.querySelector('.govuk-summary-list__value')?.textContent.trim()
      ])
    )
}

test.describe('placeholders and Kit-only answers on a taken plants page', () => {
  let overlay
  let notificationPath

  test.beforeEach(async ({ page }) => {
    overlay = overlayOf(SET_ID)
    await signInToOverlay(page, overlay)
    await addExamples(page, overlay)
    notificationPath = await notificationWhereRealPageRenders(
      page,
      overlay,
      'identification-numbers'
    )
  })

  test.afterEach(() => removeOwnPages(SET_ID))

  test('posts the stated placeholder for a required field the page dropped, and the real check answers page shows it', async ({
    page
  }) => {
    const {
      form,
      page: row,
      notificationPath: notificationWithTwoFields
    } = await readFormOf(page, overlay, 'identification-numbers', {
      minimumFields: 2
    })
    const [droppedField, ...rest] = form.fields
    const kept = rest.at(-1)
    takePage({
      setId: SET_ID,
      form: { fields: [kept] },
      page: row,
      heading: 'Taken page',
      fields: form.fields.map(mandatory),
      placeholders: { [droppedField.name]: PLACEHOLDER }
    })
    await page.goto(`${notificationWithTwoFields}/${row.slug}`)

    await page.locator(`[name="${kept.name}"]`).fill('KEPT54321')
    await continueButton(page).click()

    const checkAnswers = await (
      await realGet(
        page,
        overlay,
        `${notificationWithTwoFields}/notification-view`
      )
    ).text()
    expect(checkAnswers).toContain(PLACEHOLDER)
  })

  test('lists a page that drops a gate-read field under needs a person and shows the real heading', async ({
    page
  }) => {
    const { form, page: row } = await readFormOf(
      page,
      overlay,
      'identification-numbers'
    )
    const [field] = form.fields
    takePage({
      setId: SET_ID,
      form: { fields: [field] },
      page: row,
      heading: 'Taken page',
      fields: [
        {
          ...mandatory(field),
          name: 'commodityType',
          gateRead: true,
          controls: ['commodityType']
        }
      ]
    })

    await page.goto(`/tools/real-journeys/${overlay.id}`)

    await expect(page.locator('#needs-a-person')).toContainText('commodityType')
    await page.goto(`${notificationPath}/${row.slug}`)
    const real = await realPageCopy(
      page,
      overlay,
      `${notificationPath}/${row.slug}`
    )
    await expect(page.locator('h1').first()).toHaveText(
      await real.locator('h1').first().innerText()
    )
  })

  test('keeps an extra answer in the session and leaves the real check answers rows as the real fields give them', async ({
    page
  }) => {
    const { form, page: row } = await readFormOf(
      page,
      overlay,
      'identification-numbers'
    )
    const rowsBefore = await checkAnswerRowsOf(
      page,
      overlay,
      `${notificationPath}/notification-view`
    )
    const extra = {
      name: 'extraNote',
      label: 'Extra note',
      kind: 'text',
      controls: ['extraNote']
    }
    takePage({
      setId: SET_ID,
      form: { fields: [...form.fields, extra] },
      page: row,
      heading: 'Taken page',
      fields: form.fields.map(mandatory)
    })
    await page.goto(`${notificationPath}/${row.slug}`)
    await page.locator('[name="extraNote"]').fill('EXTRA-ANSWER')
    await continueButton(page).click()

    await page.goto(`${notificationPath}/${row.slug}`)

    await expect(page.locator('[name="extraNote"]')).toHaveValue('EXTRA-ANSWER')
    expect(
      await checkAnswerRowsOf(
        page,
        overlay,
        `${notificationPath}/notification-view`
      )
    ).toEqual(rowsBefore)
  })
})
