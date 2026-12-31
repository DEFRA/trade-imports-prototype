const { test, expect } = require('@playwright/test')
const {
  MOBILE_VIEWPORT,
  boxOf,
  expectNoSidewaysScroll
} = require('./helpers/layout')
const { expectNoAxeViolations } = require('./helpers/axe')
const { copyOf, hasJourney } = require('./helpers/journey')
const {
  cancelAmendOnTheJourney,
  confirmAmendOnTheJourney,
  pressReviewActionFor
} = require('./helpers/notification-actions')
const {
  everyPageIsOnTheConvertedLayout
} = require('./helpers/converted-layout')
const { chooseNotificationType } = require('./helpers/notification-pages')
const dashboardNotifications = require('../../app/data/converted-heroku/dashboard-notifications.json')
const dashboardTemplates = require('../../app/data/converted-heroku/dashboard-templates.json')

const [exampleTemplate] = dashboardTemplates

const journeyId = 'cross-journey-dashboard'
const present = hasJourney(journeyId)
const copy = present ? copyOf(journeyId) : {}
const { base, expectHeading, expectOnPage, journey, pageOf, text } = copy

const linkTextTo = (pageId, goto) =>
  pageOf(pageId).links.find((link) => link.goto === goto).text

everyPageIsOnTheConvertedLayout([journeyId])

test.describe('cross-journey dashboard', () => {
  test.skip(!present, `the ${journeyId} journey has been removed`)

  test('the header shows the dashboard, templates, address book and account items', async ({
    page
  }) => {
    await page.goto(`${base}/home`)

    await expect(page.locator('.govuk-service-navigation__item')).toHaveText(
      journey.header.menu.links.map((link) => link.text)
    )
  })

  test('Create new on the home opens the notification type page', async ({
    page
  }) => {
    await page.goto(`${base}/home`)
    await page.getByRole('button', { name: text('home', 'createNew') }).click()

    await expectOnPage(page, 'notification-type')
    await expectHeading(page, 'notification-type')
  })

  test('the notification type page refuses no answer with its error, opens the origin page for a chosen type, and checks that type when opened again', async ({
    page
  }) => {
    await page.goto(`${base}/home`)
    await page.getByRole('button', { name: text('home', 'createNew') }).click()

    await page
      .getByRole('button', { name: copy.button('notification-type') })
      .click()

    await expectOnPage(page, 'notification-type')
    await expect(page.locator('.govuk-error-summary')).toContainText(
      copy.error('notification-type')
    )
    await expect(page.locator('.govuk-error-message')).toContainText(
      copy.error('notification-type')
    )

    await chooseNotificationType(page, copy, 'germinal-products')
    await expectOnPage(page, 'origin-of-the-import')
    await page.goto(pageOf('notification-type').path)

    await expect(
      page.getByLabel(copy.option('notification-type', 'germinal-products'))
    ).toBeChecked()
  })

  test('Create new on the live animals dashboard opens the origin page', async ({
    page
  }) => {
    await page.goto(`${base}/live-animals`)
    await page
      .getByRole('button', {
        name: text('live-animals', 'dashboard').createNew
      })
      .click()

    await expectOnPage(page, 'origin-of-the-import')
    await expectHeading(page, 'origin-of-the-import')
  })

  test('deleting a notification returns to the home and the type dashboard then names it in its banner', async ({
    page
  }) => {
    const { reference } = dashboardNotifications.notifications.find(
      ({ categoryLabel }) =>
        categoryLabel ===
        text('live-animals', 'notificationTypeNames')['live-animals']
    )

    await page.goto(`${base}/delete-notification?reference=${reference}`)
    await page
      .getByRole('button', {
        name: text('delete-notification', 'deleteConfirmation').confirm
      })
      .click()

    await expect(page).toHaveURL(`${base}/home`)
    await page.goto(`${base}/live-animals`)
    await expect(
      page.locator('.govuk-notification-banner--success')
    ).toContainText(
      text('live-animals', 'dashboard').deleted.replace(
        '{reference}',
        reference
      )
    )
  })

  test('deleting a template returns to the templates, which name it in their banner', async ({
    page
  }) => {
    await page.goto(`${base}/delete-template?template=${exampleTemplate.id}`)
    await page
      .getByRole('button', {
        name: text('delete-template', 'deleteConfirmation').confirm
      })
      .click()

    await expectOnPage(page, 'templates')
    await expect(
      page.locator('.govuk-notification-banner--success')
    ).toContainText(
      text('templates', 'deleted').replace('{name}', exampleTemplate.title)
    )
  })

  test('make template on a notification review opens this journey’s create template page', async ({
    page
  }) => {
    await pressReviewActionFor(page, copy, 'make-template')

    await expectOnPage(page, 'create-template')
  })

  test('copy as new on a notification review opens this journey’s overview', async ({
    page
  }) => {
    await pressReviewActionFor(page, copy, 'copy-as-new')

    await expectOnPage(page, 'notification-hub')
  })

  test('yes, amend starts the amend on this journey, opening its review as Amend with Cancel amend', async ({
    page
  }) => {
    await confirmAmendOnTheJourney(page, copy)
  })

  test('cancel amend, confirmed in its dialog, returns to the notification’s review', async ({
    page
  }) => {
    const reference = await confirmAmendOnTheJourney(page, copy)

    await cancelAmendOnTheJourney(page, copy, reference)
  })

  test('the address book opens its add page', async ({ page }) => {
    await page.goto(`${base}/address-book`)
    await page
      .getByRole('button', {
        name: linkTextTo('address-book', 'address-book-add')
      })
      .click()

    await expectOnPage(page, 'address-book-add')
    await expectHeading(page, 'address-book-add')
  })

  test('the home shows the cross-type dashboard with the page file heading and a link to each type dashboard', async ({
    page
  }) => {
    await page.goto(`${base}/home`)

    await expectHeading(page, 'home')
    await expect(
      page.locator(`main a[href="${base}/live-animals"]`).first()
    ).toBeVisible()
    await expect(
      page.locator(`main a[href="${base}/germinal-products"]`).first()
    ).toBeVisible()
  })

  for (const pageId of ['live-animals', 'germinal-products']) {
    test(`${pageId} is headed with its type name, goes back to the home and links its summary to the type's lists`, async ({
      page
    }) => {
      const typeName = text(pageId, 'notificationTypeNames')[pageId]
      const summary = text(pageId, 'dashboard').summary

      await page.goto(`${base}/${pageId}`)

      await expect(page.getByRole('heading', { level: 1 })).toHaveText(typeName)
      await expect(
        page.getByRole('link', { name: text(pageId, 'dashboard').back })
      ).toHaveAttribute('href', `${base}/home`)
      await expect(
        page.getByRole('heading', { level: 2, name: summary.heading })
      ).toBeVisible()
      await expect(
        page.getByRole('link', { name: summary.actionNeeded.link })
      ).toHaveAttribute('href', `${base}/actions?category=${pageId}`)
      await expect(
        page.getByRole('link', { name: summary.statusUpdated.link })
      ).toHaveAttribute('href', `${base}/changes?category=${pageId}`)
    })
  }

  for (const pageId of ['actions', 'changes', 'inspection', 'templates']) {
    test(`${pageId} shows its heading from the page file`, async ({ page }) => {
      await page.goto(`${base}/${pageId}`)

      await expectHeading(page, pageId)
    })
  }

  test('creating a template opens its name page with the page file heading', async ({
    page
  }) => {
    await page.goto(`${base}/create-template`)

    await expectHeading(page, 'create-template')
    await expect(page.locator('main')).toContainText(
      text('create-template', 'caption')
    )
  })

  test('viewing a template opens its page with the page file caption and a link to delete it', async ({
    page
  }) => {
    await page.goto(`${base}/view-template?template=${exampleTemplate.id}`)

    await expect(page.locator('main')).toContainText(
      text('view-template', 'caption')
    )
    await expect(
      page.getByRole('button', { name: text('view-template', 'delete') })
    ).toHaveAttribute(
      'href',
      `${base}/delete-template?template=${exampleTemplate.id}`
    )
  })

  test('deleting a template asks for confirmation under the page file heading', async ({
    page
  }) => {
    await page.goto(`${base}/delete-template?template=${exampleTemplate.id}`)

    await expectHeading(page, 'delete-template')
    await expect(page.locator('main')).toContainText(
      text('delete-template', 'confirmText')
    )
  })

  test('discarding a template draft with no draft returns to the templates', async ({
    page
  }) => {
    await page.goto(`${base}/discard-template`)

    await expect(page).toHaveURL(`${base}/templates`)
  })

  test('the address book shows its heading from the page file', async ({
    page
  }) => {
    await page.goto(`${base}/address-book`)

    await expectHeading(page, 'address-book')
  })

  test('an unknown notification reference on the delete page returns to the home', async ({
    page
  }) => {
    await page.goto(`${base}/delete-notification?reference=GBN-NONE`)

    await expect(page).toHaveURL(`${base}/home`)
  })

  test('following the live animals card from the home opens that dashboard', async ({
    page
  }) => {
    await page.goto(`${base}/home`)
    await page.locator(`main a[href="${base}/live-animals"]`).first().click()

    await expect(page).toHaveURL(`${base}/live-animals`)
  })
})

test.describe('cross-journey dashboard cards', () => {
  test.skip(!present, `the ${journeyId} journey has been removed`)

  for (const pageId of ['live-animals', 'templates']) {
    test(`the ${pageId} cards pair each term with its value in a valid description list`, async ({
      page
    }) => {
      await page.goto(`${base}/${pageId}?preview=1`)

      await expectNoAxeViolations(page, {
        rules: ['definition-list', 'dlitem']
      })
    })
  }
})

test.describe('cross-journey dashboard layout', () => {
  test.skip(!present, `the ${journeyId} journey has been removed`)

  test('the summary heading sits above the summary cards with space below it', async ({
    page
  }) => {
    await page.goto(`${base}/live-animals?preview=1`)

    const heading = await boxOf(page.locator('#dashboard-summary-heading'))
    const firstCardTitle = await boxOf(
      page.locator('.app-notification-dashboard-glance-card__title')
    )
    expect(firstCardTitle.y - (heading.y + heading.height)).toBeGreaterThan(20)
  })

  test.describe('on a mobile', () => {
    test.use({ viewport: MOBILE_VIEWPORT })

    test('the search button sits beside the end of the search box', async ({
      page
    }) => {
      await page.goto(`${base}/live-animals?preview=1`)

      const input = await boxOf(
        page.locator('.app-notification-dashboard-search__input')
      )
      const button = await boxOf(
        page.locator('.app-notification-dashboard-search__button')
      )
      expect(
        Math.abs(button.y + button.height - (input.y + input.height))
      ).toBeLessThan(5)
    })

    test('the home summary cards stack in one column', async ({ page }) => {
      await page.goto(`${base}/home?preview=1`)

      const lefts = await page
        .locator(
          '.app-overall-dashboard-section__cards .app-notification-dashboard-glance-card__title'
        )
        .evaluateAll((titles) =>
          titles.map((title) => title.getBoundingClientRect().left)
        )
      expect(new Set(lefts).size).toBe(1)
      await expectNoSidewaysScroll(page)
    })
  })
})
