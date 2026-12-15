const { test } = require('@playwright/test')
const { createPace } = require('../../scripts/walkthrough/human-pace')
const { PACES, paceFromEnv } = require('../../scripts/walkthrough/pace')
const {
  readHandoffPlan,
  readPlan,
  onlyFromEnv
} = require('../../scripts/walkthrough/plan')
const { handoffOf } = require('../../scripts/walkthrough/options')
const { createWalk } = require('../../scripts/walkthrough/steps')
const { walkStory } = require('../../scripts/walkthrough/walk-story')
const {
  STORY_TIMEOUT_MS,
  givePassword,
  overlayOf,
  overlayServices
} = require('../base/support')

const CHECKOUT_CONFIG_FILE = require.resolve('./checkout.walkthrough.config')
const pace = PACES[paceFromEnv(process.env.WALKTHROUGH_PACE).name]

const planOfRun = () =>
  process.env.WALKTHROUGH_HANDOFF
    ? readHandoffPlan(handoffOf(process.env.WALKTHROUGH_HANDOFF))
    : readPlan({ only: onlyFromEnv(process.env.WALKTHROUGH_ONLY) })

for (const journey of planOfRun()) {
  test.describe(journey.title, () => {
    for (const story of journey.stories) {
      test(story.name, async ({ page }, testInfo) => {
        test.setTimeout(STORY_TIMEOUT_MS)
        const overlay = overlayOf(story.setId)
        await givePassword(page)
        const walk = createWalk({
          page,
          testInfo,
          pace: createPace(page, pace)
        })

        await walkStory(
          walk,
          journey,
          story,
          overlayServices({
            page,
            overlay,
            checkoutConfigFile: CHECKOUT_CONFIG_FILE
          })
        )
      })
    }
  })
}
