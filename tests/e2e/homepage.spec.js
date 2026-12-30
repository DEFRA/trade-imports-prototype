const fs = require('fs')
const path = require('path')
const { test, expect } = require('@playwright/test')
const { SECTIONS, STATUSES } = require('../../app/config/shared/journeys')
const { loadJourney } = require('../../app/lib/journey-engine')
const { loadYaml } = require('../../app/lib/journey-engine/yaml')
const {
  snapshotJourneyIds
} = require('../../app/lib/journey-engine/snapshot-record')
const { copyOf } = require('./helpers/journey')
const { journeyCard } = require('./helpers/journey-card')

const SECTION_IDS_WITH_CARDS = [
  'latest-design',
  'build',
  'testing',
  'experimental',
  'earlier',
  'examples'
]

const snapshotHomepages = () =>
  snapshotJourneyIds().map(
    (journeyId) =>
      loadYaml(
        fs.readFileSync(
          path.join(__dirname, '../../content', journeyId, 'journey.yaml'),
          'utf8'
        )
      ).homepage
  )

test.describe('homepage', () => {
  test('lists each snapshot journey under the section its status puts it in, with the title its journey gives it', async ({
    page
  }) => {
    await page.goto('/')

    const homepages = snapshotHomepages()
    expect(homepages.length).toBeGreaterThan(0)
    for (const { title, status } of homepages) {
      const section = page.locator(`#${STATUSES[status].section}`)
      await expect(
        section.locator('.journey-card').filter({
          has: page
            .locator('h2')
            .filter({ hasText: new RegExp(`${title}\\s*$`) })
        })
      ).toHaveCount(1)
    }
  })

  test('shows on each snapshot journey card the frontend and short commit its record names', async ({
    page
  }) => {
    await page.goto('/')

    for (const journeyId of snapshotJourneyIds()) {
      const { source } = JSON.parse(
        fs.readFileSync(
          path.join(__dirname, '../../snapshots', journeyId, 'snapshot.json'),
          'utf8'
        )
      )
      const sourceLine = `Source: ${source.frontend} frontend at commit ${source.commit.slice(0, 7)}.`
      await expect(
        page.locator('.journey-card').filter({ hasText: sourceLine })
      ).toHaveCount(1)
    }
  })

  test('lists the sections that hold cards, in order, under their headings', async ({
    page
  }) => {
    await page.goto('/')

    const headings = (
      await page.locator('main .app-homepage-section > h2').allTextContents()
    ).map((heading) => heading.trim())

    expect(headings).toEqual(
      SECTION_IDS_WITH_CARDS.map(
        (id) => SECTIONS.find((section) => section.id === id).heading
      )
    )
  })

  test('Sign-in to dashboard and Cross-journey dashboard sit under the experimental section with their update dates and their details', async ({
    page
  }) => {
    await page.goto('/')

    const experimental = SECTIONS.find(
      (section) => section.id === 'experimental'
    )
    const section = page.locator(`#${experimental.id}`)
    await expect(section.locator(`#${experimental.id}-heading`)).toHaveText(
      experimental.heading
    )
    await expect(section).toContainText(experimental.line)
    for (const journeyId of [
      'sign-in-to-dashboard',
      'cross-journey-dashboard'
    ]) {
      const { title, changesTitle } = loadJourney(journeyId).homepage
      const card = section.locator(journeyCard(page, title))
      await expect(card).toHaveCount(1)
      await expect(card).toContainText(/Last updated: \d{1,2} \w+ \d{4}/)
      await expect(card.locator('summary')).toContainText(changesTitle)
    }
  })

  test('the all versions card sits under the section its status puts it in and opens the index of versions', async ({
    page
  }) => {
    const allVersions = loadJourney('heroku-pages')
    const { title, status } = allVersions.homepage
    await page.goto('/')

    const card = page
      .locator(`#${STATUSES[status].section}`)
      .locator(journeyCard(page, title))
    await expect(card).toHaveCount(1)
    await card.getByRole('link', { name: /^Start prototype/ }).click()

    await copyOf('heroku-pages').expectHeading(page, allVersions.start)
  })

  test('the intro link opens the index of versions', async ({ page }) => {
    const allVersions = loadJourney('heroku-pages')
    await page.goto('/')

    await page
      .locator(
        'main .govuk-grid-column-two-thirds a[href="/heroku-pages/index"]'
      )
      .click()

    await copyOf('heroku-pages').expectHeading(page, allVersions.start)
  })
})
