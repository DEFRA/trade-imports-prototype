const { test, expect } = require('@playwright/test')
const {
  overlayOf,
  signInToOverlay,
  addExamples,
  realPost,
  notificationWhereRealPageRenders,
  draftNotificationPaths,
  readFormOf,
  pageWithHtml,
  continueButton
} = require('./support')
const { takePage, removeOwnPages } = require('./taken-pages')

const PAGES = [
  {
    setId: 'high-risk-plants',
    kind: 'radio',
    pageId: 'arrival-status',
    refusable: true
  },
  {
    setId: 'high-risk-plants',
    kind: 'confirmation',
    pageId: 'declaration',
    refusable: true
  },
  {
    setId: 'high-risk-plants',
    kind: 'free text',
    pageId: 'identification-numbers',
    refusable: false
  },
  {
    setId: 'high-risk-plants',
    kind: 'date',
    pageId: 'arrival-details',
    refusable: true
  },
  {
    setId: 'high-risk-plants',
    kind: 'type-ahead',
    pageId: 'origin',
    refusable: true
  },
  {
    setId: 'germinal-products',
    kind: 'radio',
    pageId: 'import-reason',
    refusable: false
  },
  {
    setId: 'germinal-products',
    kind: 'free text',
    pageId: 'consignmentDetails',
    refusable: false
  },
  {
    setId: 'germinal-products',
    kind: 'date',
    pageId: 'port-of-entry',
    refusable: true
  },
  {
    setId: 'germinal-products',
    kind: 'type-ahead',
    pageId: 'origin',
    refusable: true
  }
]

const datePartsDaysFromToday = (daysFromToday) => {
  const date = new Date(Date.now() + daysFromToday * 24 * 60 * 60 * 1000)
  const pad = (number) => String(number).padStart(2, '0')
  return {
    text: `${pad(date.getDate())}/${pad(date.getMonth() + 1)}/${date.getFullYear()}`,
    day: String(date.getDate()),
    month: String(date.getMonth() + 1),
    year: String(date.getFullYear())
  }
}

const answersFor = (form) =>
  form.fields.flatMap((field) => {
    const chosenOption =
      field.options?.find(({ checked }) => checked) ??
      field.options?.find(({ value }) => value)
    if (
      field.kind === 'radios' ||
      field.kind === 'checkboxes' ||
      field.kind === 'select'
    ) {
      return [{ field, name: field.name, value: chosenOption.value }]
    }
    if (field.kind === 'date-picker') {
      return [
        { field, name: field.name, value: datePartsDaysFromToday(7).text }
      ]
    }
    if (field.kind === 'date-parts') {
      const date = datePartsDaysFromToday(7)
      return field.controls.map((name) => ({
        field,
        name,
        value: date[name.split('-').pop()]
      }))
    }
    return [{ field, name: field.name, value: field.value || '1' }]
  })

const fillOnPage = async (page, { field, name, value }) => {
  if (field.kind === 'radios' || field.kind === 'checkboxes') {
    await page.locator(`input[name="${name}"][value="${value}"]`).check()
  } else if (field.kind === 'select') {
    await page.locator(`select[name="${name}"]`).selectOption(value)
  } else {
    await page.locator(`[name="${name}"]`).fill(value)
  }
}

const errorSummaryOf = (html) =>
  /govuk-error-summary__list[\s\S]*?<\/ul>/.exec(html)?.[0] ??
  html.slice(0, 400)

const locationPath = async (response) => {
  const location = response.headers.get('location')
  if (!location) {
    throw new Error(
      `The real page answered ${response.status} with no Location: ${errorSummaryOf(await response.text())}`
    )
  }
  return new URL(location, 'http://x').pathname
}

const clearAnswer = async (page, field) => {
  if (field.kind === 'radios' || field.kind === 'checkboxes') {
    await page
      .locator(`input[name="${field.name}"]`)
      .evaluateAll((inputs) =>
        inputs.forEach((input) => (input.checked = false))
      )
  } else if (field.kind === 'select') {
    await page.locator(`select[name="${field.name}"]`).selectOption('')
  } else {
    await Promise.all(
      field.controls.map((name) => page.locator(`[name="${name}"]`).fill(''))
    )
  }
}

const withoutNotificationId = (pathname) =>
  pathname.replace(/\/notifications\/[^/]+/, '/notifications/:id')

const pathOnAnotherNotification = async (
  page,
  overlay,
  { notificationPath, slug }
) => {
  const [other] = (await draftNotificationPaths(page, overlay, slug)).filter(
    (candidate) => candidate !== notificationPath
  )
  if (!other) {
    throw new Error(`No second seeded notification renders ${slug}`)
  }
  return `${other}/${slug}`
}

const answersOf = (answers) =>
  Object.fromEntries(answers.map(({ name, value }) => [name, value]))

for (const { setId, kind, pageId, refusable } of PAGES) {
  const refusalTest = refusable ? test : test.skip

  test.describe(`a taken ${setId} ${kind} page (${pageId})`, () => {
    let overlay
    let notificationPath
    let form
    let row

    test.beforeEach(async ({ page }) => {
      overlay = overlayOf(setId)
      await signInToOverlay(page, overlay)
      await addExamples(page, overlay)
      ;({ form, page: row } = await readFormOf(page, overlay, pageId))
      notificationPath = await notificationWhereRealPageRenders(
        page,
        overlay,
        row.slug
      )
      takePage({ setId, form, page: row, heading: 'Taken page' })
    })

    test.afterEach(() => removeOwnPages(setId))

    test('moves on to the page the real page moves on to', async ({ page }) => {
      const answers = answersFor(form)
      const path = `${notificationPath}/${row.slug}`
      const directPostPath =
        kind === 'confirmation'
          ? await pathOnAnotherNotification(page, overlay, {
              notificationPath,
              slug: row.slug
            })
          : path
      const expected = withoutNotificationId(
        await locationPath(
          await realPost(page, overlay, directPostPath, answersOf(answers))
        )
      )
      await page.goto(path)

      for (const answer of answers) {
        await fillOnPage(page, answer)
      }
      await continueButton(page).click()

      expect(withoutNotificationId(new URL(page.url()).pathname)).toBe(expected)
    })

    refusalTest(
      'shows the messages the real page gives for an empty submit in its own error summary',
      async ({ page }) => {
        const path = `${notificationPath}/${row.slug}`
        const realRefusal = await realPost(page, overlay, path, {})
        expect(realRefusal.status).toBe(400)
        const copy = await pageWithHtml(page, await realRefusal.text())
        const realMessages = await copy
          .locator('.govuk-error-summary__list a')
          .allInnerTexts()
        expect(realMessages.length).toBeGreaterThan(0)
        await page.goto(path)
        for (const field of form.fields) {
          await clearAnswer(page, field)
        }

        await continueButton(page).click()

        await expect(page.locator('.govuk-error-summary__list a')).toHaveText(
          realMessages
        )
      }
    )
  })
}
