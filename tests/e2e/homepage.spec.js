const fs = require('fs')
const path = require('path')
const yaml = require('js-yaml')
const { test, expect } = require('@playwright/test')
const { SECTIONS, STATUSES } = require('../../app/config/shared/journeys')
const { longDate } = require('../../app/lib/journey-engine/dates')
const {
  snapshotJourneyIds
} = require('../../app/lib/journey-engine/snapshot-record')

const SECTION_IDS_WITH_CARDS = ['latest-design', 'testing', 'experimental']

const herokuEntry = yaml
  .load(
    fs.readFileSync(
      path.join(__dirname, '../../app/config/shared/journeys.yaml'),
      'utf8'
    )
  )
  .journeys.find((journey) => journey.id === 'heroku')

function herokuCard(page) {
  return page.locator('.journey-card').filter({
    has: page.getByRole('heading', { name: herokuEntry.title })
  })
}

const snapshotHomepages = () =>
  snapshotJourneyIds().map(
    (journeyId) =>
      yaml.load(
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

  test('the two converted journeys sit under the experimental section with their update dates and design changes', async ({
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
    for (const title of ['Sign-in to dashboard', 'Cross-journey dashboard']) {
      const card = section.locator('.journey-card', { hasText: title })
      await expect(card).toHaveCount(1)
      await expect(card).toContainText(/Last updated: \d{1,2} \w+ \d{4}/)
      await expect(card.locator('summary')).toContainText('Design changes')
    }
  })

  test('the Heroku prototype card shows its last updated date', async ({
    page
  }) => {
    await page.goto('/')

    await expect(herokuCard(page)).toContainText(
      `Last updated: ${longDate(herokuEntry.lastUpdated)}`
    )
  })

  test('the Heroku prototype card sits under the testing section', async ({
    page
  }) => {
    await page.goto('/')

    const testing = SECTIONS.find((section) => section.id === 'testing')
    await expect(
      page.locator(`#${testing.id}`).locator(herokuCard(page))
    ).toHaveCount(1)
  })
})
