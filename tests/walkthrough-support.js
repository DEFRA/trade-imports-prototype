const { createPace } = require('../scripts/walkthrough/human-pace')
const { PACES } = require('../scripts/walkthrough/pace')
const { createWalk } = require('../scripts/walkthrough/steps')

const STORY_TIMEOUT_MS = 20 * 60 * 1000

const createFastWalk = ({ page, testInfo }) =>
  createWalk({ page, testInfo, pace: createPace(page, PACES.fast) })

const givePassword = async (page) => {
  await page.goto('/manage-prototype/password')
  await page.getByLabel('Password').fill(process.env.PROTOTYPE_TEST_PASSWORD)
  await page.getByRole('button', { name: 'Continue' }).click()
}

module.exports = {
  createFastWalk,
  givePassword,
  STORY_TIMEOUT_MS
}
