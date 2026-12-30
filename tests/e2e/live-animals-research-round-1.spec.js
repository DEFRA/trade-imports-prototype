const { test, expect } = require('@playwright/test')
const { copyOf } = require('./helpers/journey')
const {
  everyPageIsOnTheConvertedLayout
} = require('./helpers/converted-layout')
const {
  addedTransportersReturnToTheTransporterChosen,
  cattleNotificationFromTheOriginToTheTransporter,
  cphNumberOpenedFromItsSectionGoesBack,
  declaredLinkAddressOf,
  headerShowsTheServiceNameAndMenuItems,
  overviewShowsItsTaskListHeadingAndSections,
  permanentAddressOpenedFromItsSectionGoesBack,
  startOpensTheOriginAsADraftWithItsReference
} = require('./helpers/converted-journey-tests')
const {
  chooseTransporterType,
  openAddTransporterFromTransporter,
  pageCopyOn,
  pickerAddressOf,
  statusReference,
  submitCattleNotificationWithContactAddress
} = require('./helpers/notification-pages')

const {
  CHED_REFERENCE_FORMAT
} = require('../../app/lib/converted-heroku/draft-reference')

const JOURNEY_ID = 'live-animals-research-round-1'
const copy = copyOf(JOURNEY_ID)
const { expectHeading, pageOf, textOf } = copy

everyPageIsOnTheConvertedLayout([JOURNEY_ID])

test.describe(`the ${JOURNEY_ID} journey`, () => {
  headerShowsTheServiceNameAndMenuItems(JOURNEY_ID)

  startOpensTheOriginAsADraftWithItsReference(JOURNEY_ID, {
    referenceName: 'CHEDA',
    referenceFormat: CHED_REFERENCE_FORMAT,
    referenceEnding: / - CHEDA$/
  })

  test('Cancel on the add private transporter page opens the journey’s own dashboard', async ({
    page
  }) => {
    await page.goto(`${copy.base}/start`)
    await openAddTransporterFromTransporter(page, copy)
    await chooseTransporterType(page, copy, 'private')

    await page
      .getByRole('button', { name: textOf('transporter-add-private').cancel })
      .click()

    await expect(page).toHaveURL(pageOf('dashboard').path)
  })

  test('Save and return on what are you importing opens the journey’s own overview', async ({
    page
  }) => {
    await page.goto(`${copy.base}/start`)
    await page.goto(pageOf('what-are-you-importing').path)

    await page
      .getByRole('button', {
        name: textOf('what-are-you-importing').saveAndReturn
      })
      .click()

    await expect(page).toHaveURL(pageOf('notification-hub').path)
  })

  test('upload documents shows the page file’s intro and offers its document types, the health certificate first', async ({
    page
  }) => {
    const words = textOf('upload-documents')
    await page.goto(`${copy.base}/start`)

    await page.goto(pageOf('upload-documents').path)

    await expectHeading(page, 'upload-documents')
    await expect(pageCopyOn(page, words.intro)).toBeVisible()
    await expect(
      page.getByLabel(words.documentTypes.label).locator('option')
    ).toHaveText([
      words.documentTypes.selectOne,
      ...words.documentTypes.options.map(({ text }) => text)
    ])
  })

  test('the place of destination picker shows the page file’s warning, and roles and addresses goes from its heading straight to its form', async ({
    page
  }) => {
    await page.goto(`${copy.base}/start`)

    await page.goto(pickerAddressOf(copy, 'place-of-destination'))

    await expect(
      page.locator('.app-consignment-address-select-page__warning')
    ).toContainText(
      textOf('consignment-address-select').sectionWarnings[
        'place-of-destination'
      ]
    )

    await page.goto(pageOf('roles-and-addresses').path)

    await expect(
      page.locator('.app-roles-and-addresses-page__header + *')
    ).toHaveClass(/app-roles-and-addresses-page__form/)
  })

  test('the picker’s Add a new address and its first row’s View open the addresses the picker declares, with the section and the picker to return to', async ({
    page
  }) => {
    const words = textOf('consignment-address-select')
    const pickerAddress = pickerAddressOf(copy, 'place-of-origin')
    await page.goto(`${copy.base}/start`)

    await page.goto(pickerAddress)

    await expect(
      page.getByRole('button', { name: words.addAddress }).first()
    ).toHaveAttribute(
      'href',
      `${declaredLinkAddressOf(copy, 'consignment-address-select', words.addAddress)}?from=place-of-origin`
    )
    const viewHref = await page
      .locator('[data-row-filter-row]')
      .first()
      .getByRole('link')
      .getAttribute('href')
    const viewAddress = new URL(viewHref, 'http://localhost')
    expect(viewAddress.pathname).toBe(
      declaredLinkAddressOf(copy, 'consignment-address-select', 'View')
    )
    expect(viewAddress.searchParams.get('return')).toBe(pickerAddress)
  })

  test('the contact address page’s add a new branch address opens the address the page declares, returning to the contact address', async ({
    page
  }) => {
    const words = textOf('contact-address-for-consignment')
    await page.goto(`${copy.base}/start`)

    await page.goto(pageOf('contact-address-for-consignment').path)

    await expect(
      page.getByRole('link', { name: words.addBranchAddress })
    ).toHaveAttribute(
      'href',
      `${declaredLinkAddressOf(copy, 'contact-address-for-consignment', words.addBranchAddress)}?from=contact-address`
    )
  })

  test('the header’s Dashboard opens the journey’s dashboard with the page file’s search heading, filter labels, results text and sort options', async ({
    page
  }) => {
    const words = textOf('dashboard')
    const { search } = words
    const dashboardLink = copy.journey.header.menu.links.find(
      ({ href }) => href === 'dashboard'
    )
    await page.goto(`${copy.base}/start`)

    await page
      .locator('.govuk-service-navigation__item')
      .getByRole('link', { name: dashboardLink.text })
      .click()

    await expect(page).toHaveURL(pageOf('dashboard').path)
    await expectHeading(page, 'dashboard')
    await expect(
      page.getByRole('heading', { level: 2, name: search.heading })
    ).toBeVisible()
    await expect(
      page.locator('.app-dashboard-search .govuk-label--s')
    ).toHaveText([
      search.keyword.label,
      search.commodity.label,
      search.bcpOrPoe.label,
      search.status.label,
      search.origin.label,
      search.consignee.label,
      search.notificationType.label,
      search.microchip.label
    ])
    await expect(page.locator('.app-dashboard-results__count')).toHaveText(
      new RegExp(`^${words.results.some.replace('{total}', '\\d+')}$`)
    )
    await expect(page.getByLabel(words.sortLabel).locator('option')).toHaveText(
      words.sortOptions.map(({ text }) => text)
    )
  })
})

test.describe('a cattle notification from the origin of the import to the transporter', () => {
  cattleNotificationFromTheOriginToTheTransporter(JOURNEY_ID, {
    landingPageId: 'upload-documents'
  })
})

test.describe('a cattle notification from the documents to the dashboard', () => {
  test('goes through roles and addresses and the contact address page to the review, submits, and opens from the journey’s dashboard read only, going back to it', async ({
    page
  }) => {
    const row = textOf('dashboard').row
    const review = textOf('review-notification')
    const reference = await submitCattleNotificationWithContactAddress(
      page,
      copy
    )

    await page
      .getByRole('link', {
        name: textOf('notification-submitted').amend.dashboard
      })
      .click()

    await expect(page).toHaveURL(pageOf('dashboard').path)
    await expectHeading(page, 'dashboard')
    const firstRow = page.locator('.app-dashboard-notification-row').first()
    await expect(firstRow.locator('dt')).toHaveText([
      row.reference,
      row.commodity,
      row.arrivalDate,
      row.status,
      row.consignee,
      row.consignor,
      row.origin
    ])
    await expect(firstRow.locator('dd').first()).toHaveText(reference)

    await firstRow.getByRole('link', { name: row.viewDetails }).click()

    await expect(page).toHaveURL(
      new RegExp(`^[^?]*${pageOf('review-notification').path}\\?submitted=`)
    )
    await expectHeading(page, 'review-notification')
    await expect(
      page.locator('.app-review-notification-page__section-heading')
    ).toHaveText(Object.values(review.sections))
    await expect(
      page.getByRole('button', { name: review.continue, exact: true })
    ).toHaveCount(0)
    await page
      .getByRole('navigation', { name: 'Back' })
      .getByRole('link')
      .click()
    await expect(page).toHaveURL(pageOf('dashboard').path)
  })

  test('Create a new notification on the submitted page opens the origin page with a new CHEDA reference', async ({
    page
  }) => {
    const submittedReference = await submitCattleNotificationWithContactAddress(
      page,
      copy
    )

    await page
      .getByRole('link', {
        name: textOf('notification-submitted').amend.newNotification
      })
      .click()

    await expectHeading(page, 'origin-of-the-import')
    await expect(statusReference(page)).toHaveText(
      new RegExp(`^${CHED_REFERENCE_FORMAT.source}$`)
    )
    await expect(statusReference(page)).not.toHaveText(submittedReference)
  })
})

test.describe('the overview, and the CPH number and permanent address pages', () => {
  overviewShowsItsTaskListHeadingAndSections(JOURNEY_ID)

  cphNumberOpenedFromItsSectionGoesBack(JOURNEY_ID)

  permanentAddressOpenedFromItsSectionGoesBack(JOURNEY_ID)
})

test.describe('adding a transporter', () => {
  addedTransportersReturnToTheTransporterChosen(JOURNEY_ID)
})

test.describe('the round 1 dashboard laid out', () => {
  test('the sort select is wide enough for its longest option', async ({
    page
  }) => {
    await page.goto(
      `${copyOf('live-animals-research-round-1').base}/dashboard?preview=1`
    )
    const sort = page.locator('.app-dashboard-results__sort-select')
    await sort.selectOption({ index: 1 })

    const widths = await sort.evaluate((select) => {
      const shown = select.getBoundingClientRect().width
      select.style.width = 'max-content'
      return { shown, needed: select.getBoundingClientRect().width }
    })
    expect(widths.shown).toBeGreaterThanOrEqual(widths.needed)
  })
})
