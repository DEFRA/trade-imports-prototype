const { test, expect } = require('@playwright/test')
const fs = require('fs')
const path = require('path')
const { copyOf } = require('./helpers/journey')
const { expectNoAxeViolations } = require('./helpers/axe')

const copy = copyOf('trade-imports-example')
const { base, heading } = copy

function headingInPlainView(viewFile) {
  const html = fs.readFileSync(
    path.join(__dirname, '../../app/views/trade-imports-example', viewFile),
    'utf8'
  )
  return html.match(/<h1[^>]*>([^<]+)<\/h1>/)[1].trim()
}

const pagesByType = [
  { type: 'a content page', url: `${base}/start`, h1: heading('start') },
  { type: 'a custom page', url: `${base}/hub`, h1: heading('hub') },
  {
    type: 'a plain Kit page',
    url: `${base}/plain`,
    h1: headingInPlainView('plain.html')
  }
]

test.describe('page types in one journey', () => {
  for (const { type, url, h1 } of pagesByType) {
    test(`${type} opens with its heading`, async ({ page }) => {
      const response = await page.goto(url)

      expect(response.status()).toBe(200)
      await expect(page.getByRole('heading', { level: 1 })).toHaveText(h1)
    })
  }
})

const EXAMPLES = 'page-type-examples'
const examples = copyOf(EXAMPLES)

const rowsShown = (page) => page.locator('.govuk-task-list__link')
const statusesShown = (page) => page.locator('.govuk-task-list__status')

async function addTransporter(page, name, registration) {
  const { fillField, submit, base: exampleBase } = examples
  await page.goto(`${exampleBase}/transporter`)
  await fillField(page, 'transporter', 'name', name)
  await fillField(page, 'transporter', 'registration', registration)
  await submit(page, 'transporter')
}

const transporterAnswers = (suffix) => ({
  name: `Haulier ${suffix}`,
  registration: `AB${suffix} CDE`
})

test.describe('date pages', () => {
  test('the GOV.UK date input shows each error from its page file and stores a valid date', async ({
    page
  }) => {
    const {
      base: exampleBase,
      expectHeading,
      expectError,
      fillDate,
      submit
    } = examples
    await page.goto(`${exampleBase}/arrival-date`)
    await expectHeading(page, 'arrival-date')

    await submit(page, 'arrival-date')
    await expectError(page, 'arrival-date', 'required')
    await expect(page.locator('.govuk-error-message')).toContainText(
      examples.error('arrival-date', 'required')
    )

    const attempts = [
      [{ day: '31', month: '2', year: '2027' }, 'invalid'],
      [{ day: '31', month: '12', year: '2026' }, 'before'],
      [{ day: '1', month: '1', year: '2028' }, 'after']
    ]
    for (const [date, key] of attempts) {
      await fillDate(page, 'arrival-date', date)
      await submit(page, 'arrival-date')
      await expectError(page, 'arrival-date', key)
    }

    await fillDate(page, 'arrival-date', {
      day: '20',
      month: '1',
      year: '2027'
    })
    await submit(page, 'arrival-date')
    await examples.expectOnPage(page, 'tasks')
    await page.goto(`${exampleBase}/check-answers`)
    await expect(page.getByRole('main')).toContainText('20 January 2027')
  })

  test('the MoJ date picker takes one d/m/yyyy box and shows each error from its page file', async ({
    page
  }) => {
    const { base: exampleBase, expectError, fillDate, submit } = examples
    await page.goto(`${exampleBase}/collection-date`)

    await submit(page, 'collection-date')
    await expectError(page, 'collection-date', 'required')

    await fillDate(page, 'collection-date', {
      day: '1',
      month: '1',
      year: '2020'
    })
    await submit(page, 'collection-date')
    await expectError(page, 'collection-date', 'before')

    await page.locator('[name="collection-date"]').fill('31/2/2030')
    await submit(page, 'collection-date')
    await expectError(page, 'collection-date', 'invalid')

    await fillDate(page, 'collection-date', {
      day: '1',
      month: '6',
      year: '2030'
    })
    await submit(page, 'collection-date')
    await examples.expectOnPage(page, 'tasks')
    await page.goto(`${exampleBase}/check-answers`)
    await expect(page.getByRole('main')).toContainText('1 June 2030')
  })
})

test.describe('options that reveal fields', () => {
  const openImportReason = async (page) => {
    const { base: exampleBase, revealedFieldBox } = examples
    await page.goto(`${exampleBase}/import-reason`)
    return revealedFieldBox(page, 'import-reason', 'other', 'other-reason')
  }

  test('the radios that reveal a field carry no ARIA attribute a radio may not have', async ({
    page
  }) => {
    await openImportReason(page)

    await expectNoAxeViolations(page, { rules: ['aria-allowed-attr'] })
  })

  const submitOtherWithoutReason = async (page) => {
    await examples.answer(page, 'import-reason', 'other')
    await examples.submit(page, 'import-reason')
  }

  test('a radios option shows its field only while it is chosen', async ({
    page
  }) => {
    const reasonBox = await openImportReason(page)
    await expect(reasonBox).toBeHidden()

    await examples.answer(page, 'import-reason', 'other')

    await expect(reasonBox).toBeVisible()
  })

  test('a radios page shows its required error from the page file', async ({
    page
  }) => {
    await openImportReason(page)

    await examples.submit(page, 'import-reason')

    await examples.expectError(page, 'import-reason', 'required')
    await expect(page.locator('.govuk-error-message')).toContainText(
      examples.error('import-reason', 'required')
    )
  })

  test('a radios revealed field shows its error in the summary and its accessible description', async ({
    page
  }) => {
    const reasonBox = await openImportReason(page)

    await submitOtherWithoutReason(page)

    const message = examples.revealedFieldError(
      'import-reason',
      'other',
      'other-reason'
    )
    await expect(page.locator('.govuk-error-summary')).toContainText(message)
    await expect(page.locator('.govuk-error-summary a')).toHaveAttribute(
      'href',
      '#other-reason'
    )
    await expect(reasonBox).toHaveAccessibleDescription(`Error: ${message}`)
    await expect(page.getByRole('group')).toHaveAccessibleDescription('')
  })

  test('a radios revealed answer is stored and shown on check answers', async ({
    page
  }) => {
    const reasonBox = await openImportReason(page)
    await submitOtherWithoutReason(page)

    await reasonBox.fill('Breeding stock')
    await examples.submit(page, 'import-reason')

    await examples.expectOnPage(page, 'tasks')
    await page.goto(`${examples.base}/check-answers`)
    await expect(page.getByRole('main')).toContainText('Breeding stock')
  })

  test('clears the revealed answer when another option is chosen', async ({
    page
  }) => {
    const reasonBox = await openImportReason(page)
    await examples.answer(page, 'import-reason', 'other')
    await reasonBox.fill('Breeding stock')
    await examples.submit(page, 'import-reason')

    await page.goto(`${examples.base}/import-reason`)
    await examples.answer(page, 'import-reason', 'commercial')
    await examples.submit(page, 'import-reason')
    await page.goto(`${examples.base}/import-reason`)
    await examples.answer(page, 'import-reason', 'other')

    await expect(reasonBox).toHaveValue('')
  })

  test('a checkboxes option reveals its field, shows its error at the field and keeps its answer', async ({
    page
  }) => {
    const {
      base: exampleBase,
      answer,
      submit,
      revealedFieldBox,
      revealedFieldError
    } = examples
    await page.goto(`${exampleBase}/documents`)
    const documentBox = revealedFieldBox(
      page,
      'documents',
      'other',
      'document-other'
    )
    await expect(documentBox).toBeHidden()

    await submit(page, 'documents')
    await examples.expectError(page, 'documents', 'required')

    await answer(page, 'documents', 'other')
    await submit(page, 'documents')
    const message = revealedFieldError('documents', 'other', 'document-other')
    await expect(page.locator('.govuk-error-summary')).toContainText(message)
    await expect(documentBox).toHaveAccessibleDescription(`Error: ${message}`)

    await documentBox.fill('Import licence')
    await submit(page, 'documents')
    await examples.expectOnPage(page, 'tasks')
    await page.goto(`${exampleBase}/check-answers`)
    await expect(page.getByRole('main')).toContainText('Import licence')
  })
})

test.describe('the task list', () => {
  const unconditional = [
    'arrival-date',
    'collection-date',
    'import-reason',
    'documents',
    'check-answers'
  ]

  test('shows each row title and status from the page file, and each row whose condition holds', async ({
    page
  }) => {
    const {
      base: exampleBase,
      taskTitle,
      statusWord,
      answer,
      submit,
      fillDate
    } = examples
    await page.goto(`${exampleBase}/tasks`)

    await expect(rowsShown(page)).toHaveText(
      unconditional.map((id) => taskTitle('tasks', id))
    )
    await expect(statusesShown(page)).toHaveText(
      unconditional.map(() => statusWord('tasks', 'notStarted'))
    )

    await page.goto(`${exampleBase}/arrival-date`)
    await fillDate(page, 'arrival-date', {
      day: '20',
      month: '1',
      year: '2027'
    })
    await submit(page, 'arrival-date')
    await expect(statusesShown(page)).toHaveText([
      statusWord('tasks', 'complete'),
      ...unconditional
        .slice(1, -1)
        .map(() => statusWord('tasks', 'notStarted')),
      statusWord('tasks', 'inProgress')
    ])

    await page.goto(`${exampleBase}/import-reason`)
    await answer(page, 'import-reason', 'commercial')
    await submit(page, 'import-reason')
    await expect(rowsShown(page)).toHaveText(
      [...unconditional.slice(0, 4), 'transporters', 'check-answers'].map(
        (id) => taskTitle('tasks', id)
      )
    )
  })
})

test.describe('the add-another list', () => {
  const summaryOf = (suffix) =>
    examples.itemSummary('transporters', transporterAnswers(suffix))

  test('opens the item page from yes, lists what was added and takes a change and a remove', async ({
    page
  }) => {
    const {
      base: exampleBase,
      optionLocator,
      submit,
      fillField,
      text
    } = examples
    await page.goto(`${exampleBase}/transporters`)
    await optionLocator(page, 'transporters', 'yes').check()
    await submit(page, 'transporters')
    await examples.expectOnPage(page, 'transporter')
    await expect(
      page.getByRole('link', { name: 'Back', exact: true })
    ).toHaveAttribute('href', examples.pageOf('transporters').path)

    await addTransporter(page, ...Object.values(transporterAnswers('1')))
    await page.goto(`${exampleBase}/transporters`)
    await expect(page.locator('.govuk-summary-list__key')).toHaveText([
      summaryOf('1')
    ])

    await page
      .getByRole('link', {
        name: `${text('transporters', 'change')} ${summaryOf('1')}`
      })
      .click()
    await expect(examples.fieldBox(page, 'transporter', 'name')).toHaveValue(
      transporterAnswers('1').name
    )
    await fillField(page, 'transporter', 'name', 'Renamed haulier')
    await submit(page, 'transporter')
    await examples.expectOnPage(page, 'transporters')
    await expect(page.locator('.govuk-summary-list__key')).toHaveText([
      examples.itemSummary('transporters', {
        name: 'Renamed haulier',
        registration: transporterAnswers('1').registration
      })
    ])

    await addTransporter(page, ...Object.values(transporterAnswers('2')))
    await page.goto(`${exampleBase}/transporters`)
    await page
      .getByRole('button', {
        name: `${text('transporters', 'remove')} ${examples.itemSummary(
          'transporters',
          {
            name: 'Renamed haulier',
            registration: transporterAnswers('1').registration
          }
        )}`
      })
      .click()
    await expect(page.locator('.govuk-summary-list__key')).toHaveText([
      summaryOf('2')
    ])
  })

  test('shows a row change and remove side by side as links of one colour', async ({
    page
  }) => {
    const { base: exampleBase, text } = examples
    await page.goto(`${exampleBase}/transporters`)
    await addTransporter(page, ...Object.values(transporterAnswers('1')))
    await page.goto(`${exampleBase}/transporters`)
    const name = `${summaryOf('1')}`
    const change = page.getByRole('link', {
      name: `${text('transporters', 'change')} ${name}`
    })
    const remove = page.getByRole('button', {
      name: `${text('transporters', 'remove')} ${name}`
    })

    const [changeBox, removeBox] = [
      await change.boundingBox(),
      await remove.boundingBox()
    ]
    expect(Math.abs(changeBox.y - removeBox.y)).toBeLessThan(2)
    expect(removeBox.x).toBeGreaterThan(changeBox.x + changeBox.width)
    const colourOf = (locator) =>
      locator.evaluate((element) => getComputedStyle(element).color)
    expect(await colourOf(remove)).toBe(await colourOf(change))
  })

  test('refuses no below the smallest number and stops asking at the largest', async ({
    page
  }) => {
    const { base: exampleBase, optionLocator, submit, expectError } = examples
    await page.goto(`${exampleBase}/transporters`)
    await optionLocator(page, 'transporters', 'no').check()
    await submit(page, 'transporters')
    await expectError(page, 'transporters', 'tooFew')

    for (const suffix of ['1', '2', '3']) {
      await addTransporter(page, ...Object.values(transporterAnswers(suffix)))
    }
    await page.goto(`${exampleBase}/transporters`)
    await expect(optionLocator(page, 'transporters', 'yes')).toHaveCount(0)
    await submit(page, 'transporters')
    await examples.expectOnPage(page, 'tasks')
  })

  test('sends an item page opened past the end of the list to the list page', async ({
    page
  }) => {
    await page.goto(`${examples.base}/transporter?_item=5`)

    await examples.expectOnPage(page, 'transporters')
    await examples.expectHeading(page, 'transporters')
  })

  test('check answers lists every item', async ({ page }) => {
    for (const suffix of ['1', '2']) {
      await addTransporter(page, ...Object.values(transporterAnswers(suffix)))
    }
    await page.goto(`${examples.base}/check-answers`)

    for (const suffix of ['1', '2']) {
      await expect(page.getByRole('main')).toContainText(
        transporterAnswers(suffix).name
      )
    }
  })

  test('returns to check answers after a change to an item and after a new item', async ({
    page
  }) => {
    const {
      base: exampleBase,
      optionLocator,
      submit,
      changeLink,
      text
    } = examples
    await addTransporter(page, ...Object.values(transporterAnswers('1')))

    await page.goto(`${exampleBase}/check-answers`)
    await changeLink(page, 'check-answers', 'transporters').click()
    await examples.expectHeading(page, 'transporters')
    await page
      .getByRole('link', {
        name: `${text('transporters', 'change')} ${summaryOf('1')}`
      })
      .click()
    await submit(page, 'transporter')
    await examples.expectHeading(page, 'transporters')
    await optionLocator(page, 'transporters', 'no').check()
    await submit(page, 'transporters')
    await examples.expectHeading(page, 'check-answers')

    await changeLink(page, 'check-answers', 'transporters').click()
    await optionLocator(page, 'transporters', 'yes').check()
    await submit(page, 'transporters')
    await examples.fillField(
      page,
      'transporter',
      'name',
      transporterAnswers('2').name
    )
    await examples.fillField(
      page,
      'transporter',
      'registration',
      transporterAnswers('2').registration
    )
    await submit(page, 'transporter')
    await examples.expectHeading(page, 'transporters')
    await optionLocator(page, 'transporters', 'no').check()
    await submit(page, 'transporters')
    await examples.expectHeading(page, 'check-answers')
  })
})
