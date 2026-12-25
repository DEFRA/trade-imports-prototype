const { createPace } = require('../scripts/walkthrough/human-pace')
const { PACES } = require('../scripts/walkthrough/pace')
const { SIDES, createWalk } = require('../scripts/walkthrough/steps')

const STORY_TIMEOUT_MS = 20 * 60 * 1000

const createFastWalk = ({ page, testInfo }) =>
  createWalk({ page, testInfo, pace: createPace(page, PACES.fast) })

const givePassword = async (page) => {
  await page.goto('/manage-prototype/password')
  await page.getByLabel('Password').fill(process.env.PROTOTYPE_TEST_PASSWORD)
  await page.getByRole('button', { name: 'Continue' }).click()
}

const openSideWalk = async ({ browser, testInfo, pace, side, origin }) => {
  const { baseURL, viewport } = testInfo.project.use
  const context = await browser.newContext({
    baseURL: origin ?? baseURL,
    viewport
  })
  const page = await context.newPage()
  return {
    context,
    walk: createWalk({ page, testInfo, pace: createPace(page, pace), side })
  }
}

/**
 * Opens one browser context for each side of a comparison and a walk on each,
 * and answers `{ walks, close }`. `origin` names the server both sides are
 * served from when it is not the one the test run started.
 */
const openSideWalks = async ({ browser, testInfo, pace, origin }) => {
  const opened = {}
  for (const side of SIDES) {
    opened[side] = await openSideWalk({
      browser,
      testInfo,
      pace,
      side,
      origin
    })
  }
  return {
    walks: { lifted: opened.lifted.walk, converted: opened.converted.walk },
    close: () => Promise.all(SIDES.map((side) => opened[side].context.close()))
  }
}

module.exports = {
  createFastWalk,
  givePassword,
  openSideWalks,
  STORY_TIMEOUT_MS
}
