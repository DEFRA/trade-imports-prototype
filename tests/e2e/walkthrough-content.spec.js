const { test, expect } = require('@playwright/test')
const {
  loadJourney,
  journeyScenarios,
  mainChain
} = require('../../app/lib/journey-engine')
const { readPlan } = require('../../scripts/walkthrough/plan')
const { runWalk } = require('../../scripts/walkthrough/steps')
const { walkContentStory } = require('../../scripts/walkthrough/drive-content')
const { createFastWalk } = require('../walkthrough-support')
const { copyOf, hasJourney } = require('./helpers/journey')

const JOURNEY_ID = 'apply-juggling-licence'
const present = hasJourney(JOURNEY_ID)

const storiesOfJourney = () =>
  present ? readPlan({ only: [JOURNEY_ID] })[0].stories : []

const walkStory = async ({ page }, testInfo, story) => {
  const walk = createFastWalk({ page, testInfo })
  await runWalk(walk, () =>
    walkContentStory(walk, story, loadJourney(JOURNEY_ID))
  )
  return walk
}

const pictureNames = (testInfo) =>
  testInfo.attachments
    .filter((attachment) => attachment.contentType === 'image/jpeg')
    .map((attachment) => attachment.name)

test.describe('walking a content journey', () => {
  test.skip(!present, `${JOURNEY_ID} is not in content/`)

  test('walks the standard story to the confirmation page, one picture for each page the engine visits', async ({
    page
  }, testInfo) => {
    const story = storiesOfJourney().find(({ kind }) => kind === 'standard')

    await walkStory({ page }, testInfo, story)

    const { expectHeading, pageOf } = copyOf(JOURNEY_ID)
    await expectHeading(page, 'confirmation')
    const chain = mainChain(loadJourney(JOURNEY_ID))
    expect(pictureNames(testInfo)).toHaveLength(chain.length)
    expect(pageOf('confirmation').path).toBe(new URL(page.url()).pathname)
  })

  test('pictures a sample that is not live as one page at its preview address', async ({
    page
  }, testInfo) => {
    const story = storiesOfJourney().find(({ kind }) => kind === 'preview')
    test.skip(!story, `${JOURNEY_ID} has no sample that is not live`)

    await walkStory({ page }, testInfo, story)

    expect(page.url()).toContain(story.start)
    expect(pictureNames(testInfo)).toHaveLength(1)
  })

  test('walks a live sample from the page its scenario address opens', async ({
    page
  }, testInfo) => {
    const story = storiesOfJourney().find(({ kind }) => kind === 'sample')
    test.skip(!story, `${JOURNEY_ID} has no live sample`)

    await walkStory({ page }, testInfo, story)

    await copyOf(JOURNEY_ID).expectHeading(page, 'confirmation')
  })

  test('walks a copy variant with the copy it chooses shown on the page that has it', async ({
    page
  }, testInfo) => {
    const story = storiesOfJourney().find(({ kind }) => kind === 'copy')
    test.skip(!story, `${JOURNEY_ID} has no copy variant`)
    const { id: pageId, copies } = journeyScenarios(
      loadJourney(JOURNEY_ID)
    ).find((entry) => entry.copies.length > 0)
    const variant = copyOf(JOURNEY_ID)
      .pageOf(pageId)
      .copyVariants.find((candidate) => candidate.id === copies[0].id)

    await walkStory({ page }, testInfo, story)

    expect(pictureNames(testInfo).join('\n')).toContain(
      variant.page.content.heading
    )
  })

  test('fails a walk that starts at an address the prototype does not answer', async ({
    page
  }, testInfo) => {
    const walk = createFastWalk({ page, testInfo })

    await expect(
      runWalk(walk, () =>
        walkContentStory(
          walk,
          { kind: 'standard', start: '/no-such-journey/start' },
          loadJourney(JOURNEY_ID)
        )
      )
    ).rejects.toThrow('unreachable')
    expect(testInfo.annotations).toContainEqual({
      type: 'Failed',
      description: 'unreachable | /no-such-journey/start answered 404'
    })
  })
})
