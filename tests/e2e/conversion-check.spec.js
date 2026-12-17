const { test, expect } = require('@playwright/test')
const { PACES } = require('../../scripts/walkthrough/pace')
const { comparePages } = require('../../scripts/walkthrough/compare-pages')
const { capturesOf } = require('../../scripts/walkthrough/comparison-run')
const { buildComparisonPlan } = require('../../scripts/walkthrough/plan')
const { SIDES } = require('../../scripts/walkthrough/steps')
const { walkComparison } = require('../../scripts/walkthrough/walk-story')
const {
  DIFFERENT_ADDRESS_POSTCODE,
  startComparisonSidesServer
} = require('../../test-support/comparison-sides-server')
const { openSideWalks } = require('../walkthrough-support')

const SAME_POSTCODE = 'SW1A 2AA'

const pair = {
  id: 'fixture-pair',
  walks: [
    {
      name: 'Whole run',
      liftedStart: '/lifted/start',
      convertedStart: '/converted/start'
    },
    {
      name: 'Extra page',
      liftedStart: '/lifted/extra',
      convertedStart: '/converted/extra'
    },
    {
      name: 'Postcode lookup',
      liftedStart: '/lifted/postcode',
      convertedStart: '/converted/postcode',
      postcodes: [SAME_POSTCODE, DIFFERENT_ADDRESS_POSTCODE]
    }
  ]
}

let sides

test.beforeAll(async () => {
  sides = await startComparisonSidesServer()
})

test.afterAll(async () => {
  await sides.close()
})

const storyNamed = (name) => {
  const [journey] = buildComparisonPlan([pair])
  return {
    journey,
    story: journey.stories.find((candidate) => candidate.name === name)
  }
}

const walkStoryNamed = async ({ browser, name }, testInfo) => {
  const { journey, story } = storyNamed(name)
  const { walks, close } = await openSideWalks({
    browser,
    testInfo,
    pace: PACES.fast,
    origin: sides.origin
  })
  try {
    await walkComparison({ walks, journey, story })
  } finally {
    await close()
  }
  const attachments = testInfo.attachments.filter(({ path }) => path)
  return {
    attachments,
    pages: comparePages({
      lifted: capturesOf(attachments, 'lifted'),
      converted: capturesOf(attachments, 'converted')
    }),
    story
  }
}

const outcomesOf = (pages) =>
  pages.map(({ step, outcome, reason }) => ({ step, outcome, reason }))

const WALK_TIMEOUT_MS = 120 * 1000

test.describe('walking both sides of a comparison', () => {
  test.describe.configure({ timeout: WALK_TIMEOUT_MS })

  test('attaches one PNG picture and one main text for each page, taken before the page is answered', async ({
    browser
  }, testInfo) => {
    const { attachments } = await walkStoryNamed(
      { browser, name: 'Whole run' },
      testInfo
    )

    const liftedAttachments = attachments
      .filter(({ name }) => name.startsWith('lifted '))
      .map(({ name, contentType }) => ({ name, contentType }))
    expect(liftedAttachments.slice(0, 4)).toEqual([
      {
        name: 'lifted 01 picture /lifted/start',
        contentType: 'image/png'
      },
      { name: 'lifted 01 text /lifted/start', contentType: 'text/plain' },
      { name: 'lifted 02 picture /lifted/text', contentType: 'image/png' },
      { name: 'lifted 02 text /lifted/text', contentType: 'text/plain' }
    ])
    expect(liftedAttachments).toHaveLength(12)
    const lifted = capturesOf(attachments, 'lifted')
    expect(lifted.map(({ text }) => text)).toEqual([
      'Start page Begin here.',
      'Where is it going?',
      'A picture page',
      'A small difference',
      'An overlay page',
      'The end'
    ])
  })

  test('fails the page whose text differs and the page whose picture differs, and passes the identical page, the page with a small difference and the page with a hidden overlay', async ({
    browser
  }, testInfo) => {
    const { pages } = await walkStoryNamed(
      { browser, name: 'Whole run' },
      testInfo
    )

    expect(outcomesOf(pages)).toEqual([
      { step: 1, outcome: 'passed', reason: undefined },
      { step: 2, outcome: 'failed', reason: 'text' },
      { step: 3, outcome: 'failed', reason: 'picture' },
      { step: 4, outcome: 'passed', reason: undefined },
      { step: 5, outcome: 'passed', reason: undefined },
      { step: 6, outcome: 'passed', reason: undefined }
    ])
  })

  test('finds the page only the converted side has missing on the lifted side', async ({
    browser
  }, testInfo) => {
    const { pages } = await walkStoryNamed(
      { browser, name: 'Extra page' },
      testInfo
    )

    expect(pages.map(({ outcome, reason }) => ({ outcome, reason }))).toEqual([
      { outcome: 'passed', reason: undefined },
      { outcome: 'missing', reason: 'liftedMissing' }
    ])
    expect(pages[1].convertedPath).toBe('/converted/extra-two')
  })

  test('types the same postcode on both sides and passes when both list the same addresses', async ({
    browser
  }, testInfo) => {
    const { pages, attachments } = await walkStoryNamed(
      { browser, name: `Postcode lookup, postcode ${SAME_POSTCODE}` },
      testInfo
    )

    for (const side of SIDES) {
      expect(capturesOf(attachments, side).at(-1).text).toContain(
        `Addresses for ${SAME_POSTCODE}`
      )
    }
    expect(pages.map(({ outcome }) => outcome)).toEqual(['passed', 'passed'])
  })

  test('fails on text for the postcode whose addresses the converted side lists differently', async ({
    browser
  }, testInfo) => {
    const { pages } = await walkStoryNamed(
      {
        browser,
        name: `Postcode lookup, postcode ${DIFFERENT_ADDRESS_POSTCODE}`
      },
      testInfo
    )

    expect(outcomesOf(pages)).toEqual([
      { step: 1, outcome: 'passed', reason: undefined },
      { step: 2, outcome: 'failed', reason: 'text' }
    ])
    expect(pages[1]).toMatchObject({
      liftedText: expect.stringContaining('1 High Street'),
      convertedText: expect.stringContaining('9 Low Street')
    })
    expect(pages[1].convertedText).toContain(DIFFERENT_ADDRESS_POSTCODE)
  })
})
