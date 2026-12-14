const { test, expect } = require('@playwright/test')
const { readPlan } = require('../../scripts/walkthrough/plan')
const { runWalk } = require('../../scripts/walkthrough/steps')
const { walkHeroku } = require('../../scripts/walkthrough/drive-heroku')
const { createFastWalk } = require('../walkthrough-support')
const { latestHerokuBasePath } = require('./helpers/heroku')

const SUBMITTED_PAGE = 'notification-submitted'

const herokuStory = () =>
  readPlan({ only: ['heroku'] })[0].stories.find(
    ({ kind }) => kind === 'heroku'
  )

test.describe('walking the latest Heroku version', () => {
  test('walks from the demo start route to the submitted page and notes that the transporter question was answered by the walk', async ({
    page
  }, testInfo) => {
    const WALK_TIMEOUT_MS = 120 * 1000
    test.setTimeout(WALK_TIMEOUT_MS)
    const story = herokuStory()
    expect(story).toBeDefined()
    const walk = createFastWalk({ page, testInfo })

    await runWalk(walk, () => walkHeroku(walk, story))

    expect(new URL(page.url()).pathname).toBe(
      `${latestHerokuBasePath()}/${SUBMITTED_PAGE}`
    )
    const answeredByDefault = testInfo.annotations
      .filter(({ type }) => type === 'Answered by default')
      .map(({ description }) => description)
    expect(answeredByDefault.join('\n')).toMatch(/transporter/i)
  })
})
