const { test, expect } = require('@playwright/test')
const { readPlan, onlyFromEnv } = require('../../scripts/walkthrough/plan')
const { WalkFailure } = require('../../scripts/walkthrough/steps')
const { walkStory } = require('../../scripts/walkthrough/walk-story')
const { createFastWalk } = require('../walkthrough-support')
const { STORY_TIMEOUT_MS, overlayOf, overlayServices } = require('./support')
const { addNewPage, removeOwnPages } = require('./taken-pages')

const ADDED_PAGE_SET_ID = 'high-risk-plants'

const overlayJourneys = readPlan({
  only: onlyFromEnv(process.env.WALKTHROUGH_ONLY)
}).filter(({ stories }) =>
  stories.some(({ kind }) => ['base', 'smoke'].includes(kind))
)

const walkOrReturnFailure = async (walk, journey, story, services) => {
  try {
    await walkStory(walk, journey, story, services)
    return null
  } catch (error) {
    if (!(error instanceof WalkFailure)) {
      throw error
    }
    return error
  }
}

const annotationsOfType = (testInfo, wanted) =>
  testInfo.annotations
    .filter(({ type }) => type === wanted)
    .map(({ description }) => description)

const failureKindsOf = (testInfo) =>
  annotationsOfType(testInfo, 'Failed')
    .map((description) => description.split(' | ')[0])
    .filter((kind) => kind !== '')

for (const journey of overlayJourneys) {
  test.describe(journey.id, () => {
    for (const story of journey.stories) {
      test(`${story.name} walks to its final page or records why it failed`, async ({
        page
      }, testInfo) => {
        test.setTimeout(STORY_TIMEOUT_MS)
        const overlay = overlayOf(story.setId)
        expect(overlay, `${story.setId} is running`).toBeDefined()
        const walk = createFastWalk({ page, testInfo })

        const failure = await walkOrReturnFailure(
          walk,
          journey,
          story,
          overlayServices({ page, overlay })
        )

        if (failure) {
          expect(failureKindsOf(testInfo)).toContain(failure.kind)
        } else {
          expect(annotationsOfType(testInfo, 'Failed')).toEqual([])
        }
        expect(testInfo.annotations.map(({ type }) => type)).toContain('Slug')
      })
    }
  })
}

test.describe('a walk through an overlay that adds a page', () => {
  test.afterEach(() => removeOwnPages(ADDED_PAGE_SET_ID))

  test('reaches check answers and notes the added page after arrival-status as reached', async ({
    page
  }, testInfo) => {
    test.setTimeout(STORY_TIMEOUT_MS)
    const overlay = overlayOf(ADDED_PAGE_SET_ID)
    expect(overlay, `${ADDED_PAGE_SET_ID} is running`).toBeDefined()
    const journey = overlayJourneys.find(({ stories }) =>
      stories.some(({ setId }) => setId === ADDED_PAGE_SET_ID)
    )
    const story = journey.stories.find(({ scenario }) =>
      scenario?.steps.some(({ slug }) => slug === 'arrival-status')
    )
    addNewPage({
      setId: ADDED_PAGE_SET_ID,
      id: 'extra-question',
      after: 'arrival-status',
      heading: 'An extra question',
      field: 'extraQuestion',
      options: ['first', 'second']
    })
    const walk = createFastWalk({ page, testInfo })
    const visited = []
    page.on('framenavigated', (frame) => {
      if (frame === page.mainFrame()) {
        visited.push(new URL(frame.url()).pathname)
      }
    })

    await walkStory(walk, journey, story, overlayServices({ page, overlay }))

    expect(
      visited.filter((path) => path.endsWith('/notification-view'))
    ).not.toEqual([])
    expect(annotationsOfType(testInfo, 'Reached added page')).toEqual([
      'extra-question'
    ])
    expect(annotationsOfType(testInfo, 'Added page not reached')).toEqual([])
  })
})
