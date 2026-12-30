const { test, expect } = require('@playwright/test')
const { copyOf, hasJourney } = require('./helpers/journey')
const { boxOf, expectWithinWidthOf } = require('./helpers/layout')
const {
  everyPageIsOnTheConvertedLayout
} = require('./helpers/converted-layout')
const {
  readCannedYaml
} = require('../../app/lib/converted-heroku/read-canned-yaml')

const introCopy = hasJourney('heroku-intro') ? copyOf('heroku-intro') : null

everyPageIsOnTheConvertedLayout(['heroku-intro', 'heroku-pages'])

test.describe('the dashboard pages that do not render on Heroku', () => {
  test.skip(!introCopy, 'heroku-intro is not present')

  const pagesWithACaption = [
    'dashboard-two',
    'dashboard-two-7-8-26',
    'dashboard-two-22-7-26',
    'dashboard-two-27-7-26',
    'dashboard-two-no-cheda-or-gbnnns',
    'dashboard-figma-1',
    'notification-details'
  ]
  const pagesWithAnIntro = pagesWithACaption.filter(
    (id) => id !== 'notification-details'
  )

  for (const id of pagesWithACaption) {
    test(`${id} shows its heading and caption`, async ({ page }) => {
      await page.goto(`${introCopy.base}/${id}`)

      await introCopy.expectHeading(page, id)
      await expect(page.locator('.govuk-caption-xl')).toHaveText(
        introCopy.text(id, 'caption')
      )
    })
  }

  for (const id of pagesWithAnIntro) {
    test(`${id} shows its heading and intro`, async ({ page }) => {
      await page.goto(`${introCopy.base}/${id}`)

      await introCopy.expectHeading(page, id)
      await expect(page.getByText(introCopy.text(id, 'intro'))).toBeVisible()
    })
  }

  test('dashboard shows its heading and results summary', async ({ page }) => {
    await page.goto(`${introCopy.base}/dashboard`)

    await introCopy.expectHeading(page, 'dashboard')
    await expect(
      page.getByText(introCopy.text('dashboard', 'resultsSummary'))
    ).toBeVisible()
  })

  const dashboardsWithABody = ['dashboard', ...pagesWithAnIntro]

  for (const id of dashboardsWithABody) {
    test(`${id} shows its buttons, its section heading and its first notification`, async ({
      page
    }) => {
      const { buttons, glance, filters, cards } =
        introCopy.pageOf(id).content.text
      const sectionHeading = (glance ?? filters).heading

      await page.goto(`${introCopy.base}/${id}`)

      for (const { text: name } of buttons) {
        await expect(
          page
            .getByRole('button', { name, exact: true })
            .or(page.getByRole('link', { name, exact: true }))
        ).toBeVisible()
      }
      await expect(
        page.getByRole('heading', { name: sectionHeading, exact: true })
      ).toBeVisible()
      await expect(
        page.getByRole('heading', { name: cards[0].reference, exact: true })
      ).toBeVisible()
    })
  }

  test('notification-details shows its continue and delete buttons', async ({
    page
  }) => {
    const id = 'notification-details'

    await page.goto(`${introCopy.base}/${id}`)

    await expect(
      page
        .getByRole('button', {
          name: introCopy.text(id, 'continueText'),
          exact: true
        })
        .or(
          page.getByRole('link', {
            name: introCopy.text(id, 'continueText'),
            exact: true
          })
        )
    ).toBeVisible()
    await expect(
      page.getByRole('button', {
        name: introCopy.text(id, 'deleteText'),
        exact: true
      })
    ).toBeVisible()
  })
})

test.describe('the intro sign in', () => {
  test.skip(!introCopy, 'heroku-intro is not present')

  test('leads to the version the sign in page names', async ({ page }) => {
    const signInId = 'sign-in'
    const [{ goto: versionPath }] = introCopy.pageOf(signInId).next

    await page.goto(`${introCopy.base}/${signInId}`)
    await introCopy.submit(page, signInId)

    expect(new URL(page.url()).pathname.endsWith(versionPath)).toBe(true)
  })
})

test.describe('the index of versions', () => {
  test.skip(!hasJourney('heroku-pages'), 'heroku-pages is not present')

  test('shows each section of the versions file in order, says where the versions came from and links to the homepage', async ({
    page
  }) => {
    const indexCopy = copyOf('heroku-pages')
    const { sections } = readCannedYaml({
      journeyId: 'heroku-pages',
      pageId: 'index',
      fileName: 'versions.yaml'
    })
    await page.goto('/heroku-pages/index')

    await expect(page.locator('main h2')).toHaveText(
      sections.map(({ heading }) => heading)
    )
    await expect(
      page.getByText(indexCopy.text('index', 'origin'), { exact: true })
    ).toBeVisible()
    await page
      .getByRole('link', {
        name: indexCopy.text('index', 'homepageLinkText'),
        exact: true
      })
      .click()
    expect(new URL(page.url()).pathname).toBe('/')
  })

  test('each choose import type layout link under the Sign-in to dashboard row opens its page, and the row describes its link without them', async ({
    page
  }) => {
    const { sections } = readCannedYaml({
      journeyId: 'heroku-pages',
      pageId: 'index',
      fileName: 'versions.yaml'
    })
    const signInToDashboard = sections
      .flatMap((section) => section.versions)
      .find((version) => version.layouts)

    await page.goto('/heroku-pages/index')
    await expect(
      page
        .locator('.govuk-task-list__item')
        .filter({ hasText: signInToDashboard.title })
        .locator('.govuk-task-list__hint a')
    ).toHaveCount(0)

    for (const layout of signInToDashboard.layouts) {
      await page.goto('/heroku-pages/index')
      const layouts = page
        .locator('.app-prototype-versions__layouts')
        .filter({ hasText: signInToDashboard.subHeading })

      await layouts
        .getByRole('link', { name: layout.text, exact: true })
        .click()

      expect(new URL(page.url()).pathname).toBe(layout.href)
    }
  })

  const researchRounds = [
    {
      journeyId: 'live-animals-research-round-2',
      dashboardPageId: 'live-animals'
    },
    {
      journeyId: 'germinal-products-research-round-1',
      dashboardPageId: 'germinal-products'
    }
  ]

  for (const { journeyId, dashboardPageId } of researchRounds) {
    test(`the ${journeyId} row opens that journey's ${dashboardPageId} dashboard`, async ({
      page
    }) => {
      const researchRound = copyOf(journeyId)
      const dashboardPath = researchRound.pageOf(dashboardPageId).path
      const { sections } = readCannedYaml({
        journeyId: 'heroku-pages',
        pageId: 'index',
        fileName: 'versions.yaml'
      })
      const researchRoundVersion = sections
        .flatMap((section) => section.versions)
        .find((version) => version.href === dashboardPath)
      await page.goto('/heroku-pages/index')

      await page
        .locator('.govuk-task-list__item')
        .filter({ hasText: researchRoundVersion.title })
        .getByRole('link')
        .first()
        .click()

      await researchRound.expectOnPage(page, dashboardPageId)
    })
  }
})

test.describe('the intro guidance pages', () => {
  test.skip(!introCopy, 'heroku-intro is not present')

  const pagesWithABannerAboveTheHeading = [
    'animals-and-animal-products',
    'animals-and-animal-product-old',
    'plants-and-plant-products',
    'plants-and-plant-products-old',
    'high-risk-food',
    'high-risk-food-old',
    'ipaffs-old'
  ]

  for (const id of pagesWithABannerAboveTheHeading) {
    test(`${id} shows its banner above its heading`, async ({ page }) => {
      await page.goto(`${introCopy.base}/${id}`)

      const banner = page.locator('.govuk-notification-banner')
      await expect(banner).toContainText(introCopy.text(id, 'bannerMessage'))
      await expect(
        banner.getByRole('link', { name: introCopy.text(id, 'bannerLinkText') })
      ).toBeVisible()
      const bannerBox = await banner.boundingBox()
      const bannerBottomEdge = bannerBox.y + bannerBox.height
      const headingTopEdge = (await page.locator('main h1').boundingBox()).y
      expect(bannerBottomEdge).toBeLessThanOrEqual(headingTopEdge)
      await introCopy.expectHeading(page, id)
    })
  }

  test('the step by step page shows each step title and its joiners once all steps are shown', async ({
    page
  }) => {
    const id = 'import-goods-into-uk'
    const { steps } = introCopy.pageOf(id).content.text

    await page.goto(`${introCopy.base}/${id}`)
    await page
      .getByRole('button', { name: introCopy.text(id, 'showAllSteps') })
      .click()

    await expect(
      page.getByRole('button', { name: introCopy.text(id, 'hideAllSteps') })
    ).toBeVisible()
    for (const step of steps) {
      await expect(page.getByText(step.title, { exact: true })).toBeVisible()
    }
    const stepLabel = introCopy.text(id, 'stepLabel')
    const expectedCircleTexts = steps.map(
      (step) => step.joiner ?? new RegExp(`^${stepLabel}\\s*${step.number}$`)
    )
    await expect(page.locator('.step-nav__circle')).toHaveText(
      expectedCircleTexts
    )
  })

  test('the notification type question shows its heading, a legend and a divider before the last option', async ({
    page
  }) => {
    const id = 'check-notification-type'
    const { legend, dividers } = introCopy.pageOf(id).content

    await page.goto(`${introCopy.base}/${id}`)

    await introCopy.expectHeading(page, id)
    await expect(page.getByRole('group', { name: legend })).toBeVisible()
    await expect(page.locator('.govuk-radios__divider')).toHaveText(
      dividers[0].text
    )
  })

  test('the sign in page shows its two fields before its links', async ({
    page
  }) => {
    const id = 'sign-in'

    await page.goto(`${introCopy.base}/${id}`)

    const passwordField = page.getByLabel(introCopy.text(id, 'passwordLabel'), {
      exact: true
    })
    const createAccountLink = page.getByRole('link', {
      name: introCopy.text(id, 'createAccount')
    })
    await expect(
      page.getByLabel(introCopy.text(id, 'emailLabel'), { exact: true })
    ).toBeVisible()
    await expect(passwordField).toBeVisible()
    await expect(createAccountLink).toBeVisible()
    const passwordBox = await passwordField.boundingBox()
    const createAccountLinkBox = await createAccountLink.boundingBox()
    expect(passwordBox.y + passwordBox.height).toBeLessThanOrEqual(
      createAccountLinkBox.y
    )
  })
})

test.describe('the intro dashboards laid out', () => {
  test.skip(!introCopy, 'the heroku-intro journey has been removed')

  for (const pageId of ['dashboard', 'dashboard-two']) {
    test(`${pageId} uses the full page width and keeps its sort select inside it`, async ({
      page
    }) => {
      await page.goto(`${introCopy.base}/${pageId}?preview=1`)
      const container = page.locator('main.govuk-main-wrapper')

      const column = await boxOf(page.locator('main .govuk-grid-row > div'))
      expect(column.width).toBeGreaterThanOrEqual(
        (await boxOf(container)).width
      )
      await expectWithinWidthOf(page.locator('main select').last(), container)
    })
  }
})

test.describe('the intro dashboard notification cards', () => {
  test.skip(!introCopy, 'the heroku-intro journey has been removed')

  test('hold only their action links, each in its own item drawn in the GOV.UK font', async ({
    page
  }) => {
    await page.goto(`${introCopy.base}/dashboard?preview=1`)
    const actions = page.locator('.govuk-summary-card__actions').first()
    const links = actions.locator('a')

    await expect(actions.locator('.govuk-summary-card__action')).toHaveCount(
      await links.count()
    )
    expect((await actions.innerText()).replace(/\s+/g, '')).toBe(
      (await links.allInnerTexts()).join('').replace(/\s+/g, '')
    )
    const fonts = await links.evaluateAll((anchors) =>
      anchors.map((anchor) => getComputedStyle(anchor).fontFamily)
    )
    expect(fonts.filter((font) => !font.includes('GDS Transport'))).toEqual([])
  })
})
