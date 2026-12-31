const { test, expect } = require('@playwright/test')
const { copyOf } = require('./helpers/journey')
const { expectNoAxeViolations } = require('./helpers/axe')
const { boxOf } = require('./helpers/layout')

const lazyJourneyId = 'renew-juggling-licence'
const linkingJourneyId = 'trade-imports-example'
const EMBED = /[?&]embed=1(&|$)/

test.describe('screen wall', () => {
  test('fetches only the screens near the viewport until it scrolls, then shows the last page', async ({
    page
  }) => {
    const copy = copyOf(lazyJourneyId)
    await page.setViewportSize({ width: 500, height: 500 })
    const requested = new Set()
    let lastScreenUrl = null
    page.on('request', (request) => {
      if (EMBED.test(request.url())) {
        requested.add(request.url())
      }
    })
    await page.route(EMBED, (route) =>
      lastScreenUrl && route.request().url().endsWith(lastScreenUrl)
        ? route.continue()
        : route.fulfill({ status: 200, contentType: 'text/html', body: '' })
    )

    await page.goto(`/tools/journeys/${lazyJourneyId}`)
    const frames = page.locator('.wall-card__frame iframe')
    const total = await frames.count()

    await expect.poll(() => requested.size).toBeGreaterThan(0)
    const beforeScrolling = requested.size
    expect(beforeScrolling).toBeLessThan(total)

    lastScreenUrl = await frames.last().getAttribute('data-src')
    await frames.last().scrollIntoViewIfNeeded()
    await expect.poll(() => requested.size).toBeGreaterThan(beforeScrolling)

    const lastPage = copy.journey.pages.find((item) =>
      lastScreenUrl.startsWith(`${item.path}?`)
    )
    const expectedHeading =
      lastPage.type === 'confirmation'
        ? copy.panelTitle(lastPage.id)
        : copy.heading(lastPage.id)
    await expect(
      page
        .frameLocator('.wall-card__frame iframe')
        .last()
        .getByRole('heading', { level: 1 })
    ).toContainText(expectedHeading)
  })

  test('asks the server for each screen once', async ({ page }) => {
    const timesAsked = new Map()
    page.on('request', (request) => {
      if (EMBED.test(request.url())) {
        timesAsked.set(request.url(), (timesAsked.get(request.url()) || 0) + 1)
      }
    })

    await page.goto(`/tools/journeys/${lazyJourneyId}`)
    await expect(
      page
        .frameLocator('.wall-card__frame iframe')
        .first()
        .getByRole('heading', { level: 1 })
    ).toBeVisible()
    const filledFrames = page.locator('.wall-card__frame iframe[srcdoc]')
    let filledAtLastPoll = -1
    await expect
      .poll(
        async () => {
          const filled = await filledFrames.count()
          const settled =
            filled === filledAtLastPoll && filled === timesAsked.size
          filledAtLastPoll = filled
          return settled
        },
        { intervals: [500] }
      )
      .toBe(true)

    expect(timesAsked.size).toBeGreaterThan(0)
    expect([...timesAsked.values()].every((count) => count === 1)).toBe(true)
  })

  test("draws one labelled edge and one card for each page the hub's links: list", async ({
    page
  }) => {
    const copy = copyOf(linkingJourneyId)
    await page.goto(`/tools/journeys/${linkingJourneyId}`)

    for (const link of copy.pageOf('hub').links) {
      await expect(
        page
          .locator('[id^="flow-diagram"] .flow-edge-label')
          .filter({ hasText: link.text })
      ).toHaveCount(1)
      await expect(page.locator(`#screen-${link.goto}`)).toHaveCount(1)
    }
  })
})

test.describe('a journey tools page', () => {
  test('keeps its screen wall out of the tab order without an axe frame failure', async ({
    page
  }) => {
    await page.goto(`/tools/journeys/${lazyJourneyId}`)
    await page.locator('iframe').first().scrollIntoViewIfNeeded()

    await expectNoAxeViolations(page, { rules: ['frame-focusable-content'] })
  })

  test('lines the header up with the page content on a wide window', async ({
    page
  }) => {
    await page.setViewportSize({ width: 1280, height: 800 })
    await page.goto(`/tools/journeys/${lazyJourneyId}`)

    const header = await boxOf(
      page.locator('.govuk-header .govuk-width-container')
    )
    const main = await boxOf(page.locator('main').locator('xpath=..'))
    expect(header.x).toBeGreaterThanOrEqual(30)
    expect(header.x).toBe(main.x)
  })
})
