const { test } = require('@playwright/test')
const { createPace } = require('../../scripts/walkthrough/human-pace')
const { PACES, paceFromEnv } = require('../../scripts/walkthrough/pace')
const {
  readComparisonPlan,
  readHandoffPlan,
  readPlan,
  onlyFromEnv
} = require('../../scripts/walkthrough/plan')
const { handoffOf } = require('../../scripts/walkthrough/options')
const { createWalk } = require('../../scripts/walkthrough/steps')
const {
  walkComparison,
  walkStory
} = require('../../scripts/walkthrough/walk-story')
const {
  STORY_TIMEOUT_MS,
  givePassword,
  openSideWalks
} = require('../walkthrough-support')

const pace = PACES[paceFromEnv(process.env.WALKTHROUGH_PACE).name]

const planOfRun = () => {
  if (process.env.WALKTHROUGH_COMPARE) {
    return readComparisonPlan({
      pairId: process.env.WALKTHROUGH_PAIR || null
    })
  }
  return process.env.WALKTHROUGH_HANDOFF
    ? readHandoffPlan(handoffOf(process.env.WALKTHROUGH_HANDOFF))
    : readPlan({ only: onlyFromEnv(process.env.WALKTHROUGH_ONLY) })
}

const testComparison = (journey, story) =>
  test(story.name, async ({ browser }, testInfo) => {
    test.setTimeout(STORY_TIMEOUT_MS)
    const { walks, close } = await openSideWalks({ browser, testInfo, pace })
    try {
      await givePassword(walks.lifted.page)
      await givePassword(walks.converted.page)
      await walkComparison({ walks, journey, story })
    } finally {
      await close()
    }
  })

const testStory = (journey, story) =>
  test(story.name, async ({ page }, testInfo) => {
    test.setTimeout(STORY_TIMEOUT_MS)
    await givePassword(page)
    const walk = createWalk({
      page,
      testInfo,
      pace: createPace(page, pace)
    })

    await walkStory(walk, journey, story)
  })

for (const journey of planOfRun()) {
  test.describe(journey.title, () => {
    for (const story of journey.stories) {
      if (story.kind === 'comparison') {
        testComparison(journey, story)
      } else {
        testStory(journey, story)
      }
    }
  })
}
