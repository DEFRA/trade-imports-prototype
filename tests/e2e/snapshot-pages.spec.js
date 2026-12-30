const { test, expect } = require('@playwright/test')
const fs = require('fs')
const path = require('path')
const {
  loadJourney,
  mainChain,
  previewData
} = require('../../app/lib/journey-engine')
const {
  NOT_WORKED_OUT_BEHIND,
  snapshotJourneyIds
} = require('../../app/lib/journey-engine/snapshot-record')
const { readPlan } = require('../../scripts/walkthrough/plan')
const { runWalk } = require('../../scripts/walkthrough/steps')
const { walkContentStory } = require('../../scripts/walkthrough/drive-content')
const { createFastWalk, STORY_TIMEOUT_MS } = require('../walkthrough-support')
const { copyOf } = require('./helpers/journey')
const { expectServiceNameOpensAPage } = require('./helpers/header')
const { expectNoAxeViolations } = require('./helpers/axe')

const templateSourceOf = (journeyPage) =>
  journeyPage.template
    ? fs.readFileSync(
        path.join(
          __dirname,
          '..',
          '..',
          'app',
          'views',
          `${journeyPage.template}.html`
        ),
        'utf8'
      )
    : ''

const defaultedFieldOf = (note) => note.split(':')[0]

const attachPicture = async (page, testInfo, name) => {
  const path = testInfo.outputPath(`${name}.jpg`)
  await page.screenshot({ path, type: 'jpeg' })
  await testInfo.attach(name, { path, contentType: 'image/jpeg' })
}

const answeredKeysOf = (journey) =>
  journey.pages.flatMap((page) => Object.keys(previewData(journey, page)))

const lastMainChainPageOf = (journey) =>
  journey.byId.get(mainChain(journey).at(-1))

const descriptionsOf = (testInfo, type) =>
  testInfo.annotations
    .filter((annotation) => annotation.type === type)
    .map(({ description }) => description)

const walkStandardStory = async ({ journeyId, page, testInfo }) => {
  const journey = loadJourney(journeyId)
  const [{ stories }] = readPlan({ only: [journeyId] })
  const story = stories.find(({ kind }) => kind === 'standard')
  const walk = createFastWalk({ page, testInfo })
  await runWalk(walk, () => walkContentStory(walk, story, journey))
  return journey
}

const expectPageHeading = async (page, { id, type }, expectHeading) => {
  if (type === 'custom') {
    await expect(page.getByRole('heading', { level: 1 }).first()).toBeVisible()
  } else {
    await expectHeading(page, id)
  }
}

test.describe('snapshot journeys', () => {
  test.setTimeout(STORY_TIMEOUT_MS)

  for (const journeyId of snapshotJourneyIds()) {
    test.describe(journeyId, () => {
      test(`the standard walk of ${journeyId} reaches the journey's last main-chain page`, async ({
        page
      }, testInfo) => {
        const journey = await walkStandardStory({ journeyId, page, testInfo })

        expect(descriptionsOf(testInfo, 'Page reached').at(-1)).toBe(
          lastMainChainPageOf(journey).path
        )
      })

      test(`the standard walk of ${journeyId} answers no preview-data field by default`, async ({
        page
      }, testInfo) => {
        const journey = await walkStandardStory({ journeyId, page, testInfo })

        expect(Object.keys(journey.preview?.data ?? {})).not.toEqual([])
        const answered = answeredKeysOf(journey)
        const defaultedFields = descriptionsOf(
          testInfo,
          'Answered by default'
        ).map(defaultedFieldOf)
        expect(
          defaultedFields.filter((field) => answered.includes(field))
        ).toEqual([])
      })

      test(`the tools page of ${journeyId} names its source and holds a Not built yet section`, async ({
        page
      }) => {
        const response = await page.goto(`/tools/journeys/${journeyId}`)

        expect(response.status()).toBe(200)
        await expect(page.locator('#snapshot-source')).toContainText(
          /Source: .+ frontend at commit [0-9a-f]{7}\./
        )
        await expect(page.locator('#not-built-yet h2')).toHaveCount(1)
      })
      test(`the tools page of ${journeyId} says how far behind the frontend it has not been worked out yet and links to its real-changes page`, async ({
        page
      }) => {
        await page.goto(`/tools/journeys/${journeyId}`)

        await expect(page.locator('#snapshot-behind')).toHaveText(
          NOT_WORKED_OUT_BEHIND
        )
        await expect(page.locator('#real-changes-page-link')).toHaveAttribute(
          'href',
          `/tools/journeys/${journeyId}/real-changes`
        )
      })

      test(`the real-changes page of ${journeyId} answers 200 and says its real changes have not been worked out`, async ({
        page
      }) => {
        const response = await page.goto(
          `/tools/journeys/${journeyId}/real-changes`
        )

        expect(response.status()).toBe(200)
        await expect(page.locator('#no-real-changes')).toBeVisible()
      })

      test(`the header's service name on ${journeyId} opens a page`, async ({
        page
      }) => {
        const journey = loadJourney(journeyId)

        await expectServiceNameOpensAPage(
          page,
          journey.byId.get(journey.start).path
        )
      })

      test('every page opens at its preview address and shows a heading', async ({
        page
      }, testInfo) => {
        const { journey, expectHeading } = copyOf(journeyId)

        for (const journeyPage of journey.pages) {
          const response = await page.goto(`${journeyPage.path}?preview=1`)

          expect(response.status()).toBe(200)
          await expectPageHeading(page, journeyPage, expectHeading)
          await attachPicture(page, testInfo, journeyPage.id)
        }
      })

      test('every page whose template holds a search box or a radio reveal sets it up without an ARIA failure', async ({
        page
      }) => {
        const pagesWithScriptedControls = loadJourney(journeyId).pages.filter(
          (journeyPage) =>
            /app-accessible-autocomplete|govuk-radios__conditional/.test(
              templateSourceOf(journeyPage)
            )
        )

        expect(pagesWithScriptedControls).not.toEqual([])
        for (const journeyPage of pagesWithScriptedControls) {
          await page.goto(`${journeyPage.path}?preview=1`)

          await expect(
            page.locator('select[data-module="app-accessible-autocomplete"]')
          ).toHaveCount(await page.locator('.autocomplete__wrapper').count())
          await expectNoAxeViolations(page, { rules: ['aria-allowed-attr'] })
        }
      })
    })
  }

  test('the tools page of High-risk plants links to its move page, which says it has not been moved', async ({
    page
  }) => {
    await page.goto('/tools/journeys/high-risk-plants')

    await page.locator('#move-page-link').click()

    await expect(page).toHaveURL('/tools/journeys/high-risk-plants/move')
    await expect(page.locator('#no-move')).toHaveText(
      'High-risk plants has not been moved onto a newer commit of its real frontend.'
    )
  })
})
