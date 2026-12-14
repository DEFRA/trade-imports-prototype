const { test, expect } = require('@playwright/test')
const {
  overlayOf,
  signInToOverlay,
  addExamples,
  continueButton,
  summaryRowsOf,
  checkAnswerRowsOf,
  realPageCopy,
  notificationWhereRealPageRenders,
  readFormOf,
  servedInventoryOf,
  PLACEHOLDER,
  mandatory
} = require('./support')
const {
  takePage,
  removeOwnPages,
  turnResearchModeOn,
  turnResearchModeOff
} = require('./taken-pages')

const PLANTS = 'high-risk-plants'

const pageTemplateOf = (body) => `{% extends "journey-engine/_page.html" %}
{% block pageBody %}
<h1 class="govuk-heading-l">{{ content.heading }}</h1>
${body}
{% endblock %}
`

const SUMMARY_LISTS_TEMPLATE =
  pageTemplateOf(`{% for list in liveData.summaryLists %}
{{ govukSummaryList({ rows: list.rows }) }}
{% endfor %}
{{ govukSummaryList({ rows: liveData.answerRows }) }}`)

const DASHBOARD_TEMPLATE = pageTemplateOf(`<ul>
{% for row in liveData.viewModel.notificationRows %}<li class="reference">{{ row.reference }}</li>{% endfor %}
</ul>`)

const HUB_TEMPLATE =
  pageTemplateOf(`{% for group in liveData.viewModel.groups %}{% for item in group.items %}
<p class="hub-item">{{ item.title.text }} | {{ item.status.tag.text or item.status.text }}</p>
{% endfor %}{% endfor %}`)

const PICKER_TEMPLATE =
  pageTemplateOf(`{% set pickerRows = liveData.viewModel.rows or liveData.viewModel.picker.rows %}
{% for row in pickerRows %}<p class="picker-name">{{ row.name }}</p>{% endfor %}`)

const rowOfPage = async (page, overlay, pageId) =>
  (
    await (
      await page.request.get(
        `/tools/real-journeys/${overlay.id}/pages/${pageId}/form.json`
      )
    ).json()
  ).page

const takeLiveDataPage = async ({ page, overlay, pageId, template, row }) => {
  takePage({
    setId: overlay.set,
    form: { fields: [] },
    page: row ?? (await rowOfPage(page, overlay, pageId)),
    heading: 'Taken live data page',
    fields: [],
    template
  })
}

const textsOf = (locator) => locator.allInnerTexts()

const trimmed = (texts) => texts.map((text) => text.replace(/\s+/g, ' ').trim())

test.describe('a taken live-data page of the plants set, read through the view model', () => {
  let overlay
  let notificationPath

  test.beforeEach(async ({ page }) => {
    overlay = overlayOf(PLANTS)
    await signInToOverlay(page, overlay)
    await addExamples(page, overlay)
    notificationPath = await notificationWhereRealPageRenders(
      page,
      overlay,
      'identification-numbers'
    )
  })

  test.afterEach(() => {
    removeOwnPages(PLANTS)
    turnResearchModeOff(PLANTS)
  })

  test('shows each real check answers row with its key and value', async ({
    page
  }) => {
    await takeLiveDataPage({
      page,
      overlay,
      pageId: 'notification-view',
      template: SUMMARY_LISTS_TEMPLATE
    })
    const realRows = await checkAnswerRowsOf(
      page,
      overlay,
      `${notificationPath}/notification-view`
    )
    expect(realRows.length).toBeGreaterThan(0)

    await page.goto(`${notificationPath}/notification-view`)

    expect(await summaryRowsOf(page)).toEqual(realRows)
  })

  test('shows the answer to a question only the prototype asks, with its label, beside the real rows', async ({
    page
  }) => {
    const { form, page: row } = await readFormOf(
      page,
      overlay,
      'identification-numbers'
    )
    takePage({
      setId: PLANTS,
      form: {
        fields: [
          ...form.fields,
          {
            name: 'extraNote',
            label: 'Extra note',
            kind: 'text',
            controls: ['extraNote']
          }
        ]
      },
      page: row,
      heading: 'Taken page',
      fields: form.fields.map(mandatory)
    })
    await page.goto(`${notificationPath}/${row.slug}`)
    await page.locator('[name="extraNote"]').fill('EXTRA-ANSWER')
    await continueButton(page).click()
    await takeLiveDataPage({
      page,
      overlay,
      pageId: 'notification-view',
      template: SUMMARY_LISTS_TEMPLATE
    })

    await page.goto(`${notificationPath}/notification-view`)

    expect(await summaryRowsOf(page)).toContainEqual([
      'Extra note',
      'EXTRA-ANSWER'
    ])
  })

  test('shows every real row except the placeholder row when research mode is on', async ({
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
      setId: PLANTS,
      form: { fields: [kept] },
      page: row,
      heading: 'Taken page',
      fields: form.fields.map(mandatory),
      placeholders: { [droppedField.name]: PLACEHOLDER }
    })
    await page.goto(`${notificationWithTwoFields}/${row.slug}`)
    await page.locator(`[name="${kept.name}"]`).fill('KEPT54321')
    await continueButton(page).click()
    await takeLiveDataPage({
      page,
      overlay,
      pageId: 'notification-view',
      template: SUMMARY_LISTS_TEMPLATE
    })
    turnResearchModeOn(PLANTS)
    const realRows = await checkAnswerRowsOf(
      page,
      overlay,
      `${notificationWithTwoFields}/notification-view`
    )
    expect(realRows.some(([, value]) => value.includes(PLACEHOLDER))).toBe(true)

    await page.goto(`${notificationWithTwoFields}/notification-view`)

    expect(await summaryRowsOf(page)).toEqual(
      realRows.filter(([, value]) => !value.includes(PLACEHOLDER))
    )
  })

  test('shows the participant own notification references on a taken dashboard', async ({
    page
  }) => {
    await takeLiveDataPage({
      page,
      overlay,
      pageId: 'dashboard',
      template: DASHBOARD_TEMPLATE
    })
    const realDashboard = await realPageCopy(page, overlay, overlay.setBase)
    const realReferences = trimmed(
      await textsOf(realDashboard.locator('.govuk-summary-card__title'))
    )
    expect(realReferences.length).toBeGreaterThan(0)

    await page.goto(overlay.setBase)

    expect(trimmed(await textsOf(page.locator('.reference')))).toEqual(
      realReferences
    )
  })

  test('shows the participant own section statuses on a taken hub', async ({
    page
  }) => {
    await takeLiveDataPage({
      page,
      overlay,
      pageId: 'hub',
      template: HUB_TEMPLATE
    })
    const realHub = await realPageCopy(page, overlay, notificationPath)
    const realItems = trimmed(
      await realHub
        .locator('.govuk-task-list__item')
        .evaluateAll((items) =>
          items.map(
            (item) =>
              `${item.querySelector('.govuk-task-list__name-and-hint')?.textContent} | ${item.querySelector('.govuk-task-list__status')?.textContent}`
          )
        )
    )
    expect(realItems.length).toBeGreaterThan(0)

    await page.goto(notificationPath)

    expect(trimmed(await textsOf(page.locator('.hub-item')))).toEqual(realItems)
  })

  test('shows the participant own choices on a taken picker', async ({
    page
  }) => {
    const pickerRow = (await servedInventoryOf(page, overlay)).find(
      ({ id }) => id === 'consignor-select'
    )
    const pickerNotification = await notificationWhereRealPageRenders(
      page,
      overlay,
      pickerRow.slug
    )
    await takeLiveDataPage({
      page,
      overlay,
      pageId: 'consignor-select',
      row: pickerRow,
      template: PICKER_TEMPLATE
    })
    const realPicker = await realPageCopy(
      page,
      overlay,
      `${pickerNotification}/${pickerRow.slug}`
    )
    const realNames = trimmed(
      await textsOf(realPicker.locator('tbody tr td:nth-child(2)'))
    )
    expect(realNames.length).toBeGreaterThan(0)

    await page.goto(`${pickerNotification}/${pickerRow.slug}`)

    expect(trimmed(await textsOf(page.locator('.picker-name')))).toEqual(
      realNames
    )
  })
})

test.describe('a taken live-data page of the live animals set, read through the view model', () => {
  const ANIMALS = 'live-animals'
  let overlay
  let notificationPath

  test.beforeEach(async ({ page }) => {
    overlay = overlayOf(ANIMALS)
    await signInToOverlay(page, overlay)
    await addExamples(page, overlay)
    notificationPath = await notificationWhereRealPageRenders(
      page,
      overlay,
      'notification-view'
    )
  })

  test.afterEach(() => removeOwnPages(ANIMALS))

  test('shows each real check answers row with its key and value', async ({
    page
  }) => {
    await takeLiveDataPage({
      page,
      overlay,
      pageId: 'notification-view',
      template: SUMMARY_LISTS_TEMPLATE
    })
    const realRows = await checkAnswerRowsOf(
      page,
      overlay,
      `${notificationPath}/notification-view`
    )
    expect(realRows.length).toBeGreaterThan(0)

    await page.goto(`${notificationPath}/notification-view`)

    expect(await summaryRowsOf(page)).toEqual(realRows)
  })
})

test.describe('a taken live-data page of the germinal products set, served from the answers mirror', () => {
  const GERMINAL = 'germinal-products'
  let overlay
  let notificationPath

  test.beforeEach(async ({ page }) => {
    overlay = overlayOf(GERMINAL)
    await signInToOverlay(page, overlay)
    await addExamples(page, overlay)
    notificationPath = await notificationWhereRealPageRenders(
      page,
      overlay,
      'import-reason'
    )
  })

  test.afterEach(() => removeOwnPages(GERMINAL))

  test('shows one row per answer given through the prototype on two pages, keyed by field name, on a taken check answers page', async ({
    page
  }) => {
    await takeLiveDataPage({
      page,
      overlay,
      pageId: 'notification-view',
      template: SUMMARY_LISTS_TEMPLATE
    })
    const { form: importReasonForm, page: importReason } = await readFormOf(
      page,
      overlay,
      'import-reason'
    )
    const { form: originForm, page: origin } = await readFormOf(
      page,
      overlay,
      'origin'
    )
    takePage({
      setId: GERMINAL,
      form: importReasonForm,
      page: importReason,
      heading: 'Why are you importing these products?'
    })
    takePage({
      setId: GERMINAL,
      form: originForm,
      page: origin,
      heading: 'Where are the products from?'
    })
    await page.goto(`${notificationPath}/${importReason.slug}`)
    const reason = page.locator('input[name="reasonForImport"]').first()
    await reason.check()
    const purpose = page
      .locator('input[name="purposeInInternalMarket"]')
      .first()
    await purpose.check()
    const chosenReason = await reason.inputValue()
    const chosenPurpose = await purpose.inputValue()
    await continueButton(page).click()
    await page.goto(`${notificationPath}/${origin.slug}`)
    await page.locator('#countryOfOrigin').selectOption({ label: 'France' })
    await page
      .locator('input[name="regionOfOriginCodeRequirement"][value="no"]')
      .check()
    await continueButton(page).click()

    await page.goto(`${notificationPath}/notification-view`)

    expect(await summaryRowsOf(page)).toEqual([
      ['reasonForImport', chosenReason],
      ['purposeInInternalMarket', chosenPurpose],
      ['transitPortOfExit', ''],
      ['transitDestinationCountry', ''],
      ['countryOfOrigin', 'FR'],
      ['regionOfOriginCodeRequirement', 'no'],
      ['regionOfOriginCodeSuffix', ''],
      ['internalReferenceNumber', '']
    ])
  })
})
