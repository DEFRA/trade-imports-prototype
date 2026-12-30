import { describe, expect, it } from 'vitest'

const {
  buildPlan,
  buildHandoffPlan,
  readContentJourneys,
  readPlan,
  slugOf,
  unknownJourneys
} = require('./plan')
const {
  journeyScenarios,
  loadJourney
} = require('../../app/lib/journey-engine')
const {
  convertedHerokuJourneys
} = require('../../test-support/converted-heroku-journeys')

const scenarioPage = {
  title: 'Years juggling',
  standard: { label: 'Standard', address: '/j/years?preview=1' },
  samples: [
    {
      id: 'veteran',
      label: 'A veteran',
      live: true,
      address: '/j/years?_scenario=veteran'
    },
    {
      id: 'novice',
      label: 'A novice',
      live: false,
      address: '/j/years?preview=1&variant=novice'
    }
  ],
  copies: [
    {
      id: 'b',
      label: 'Wording B',
      address: '/j/years?preview=1&_copy=b',
      shareAddress: '/j/start?copy=b'
    }
  ]
}

const contentJourney = {
  id: 'j',
  title: 'A journey',
  startAddress: '/j/start',
  scenarios: [scenarioPage]
}

const planOf = (inputs) => buildPlan({ journeys: [], ...inputs })

const HOMEPAGE_CONTENT_JOURNEY_IDS = [
  'apply-juggling-licence',
  'page-type-examples',
  'renew-juggling-licence',
  'review-juggling-applications',
  'germinal-products',
  'high-risk-plants',
  'live-animals',
  'trade-imports-example',
  'cross-journey-dashboard',
  'first-notification-as-built',
  'germinal-products-research-round-1',
  'heroku-first-notification',
  'heroku-intro',
  'heroku-pages',
  'import-notification',
  'live-animals-research-round-1',
  'live-animals-research-round-2',
  'sign-in-to-dashboard'
]

describe('the story of a handoff', () => {
  it('walks the journey from its start page in the frozen copy of that date', () => {
    const [journey] = buildHandoffPlan({
      journeyId: 'j',
      date: '2026-10-23',
      frozen: {
        journey: {
          name: 'A journey',
          basePath: '/handoffs/j/2026-10-23',
          start: 'start'
        }
      }
    })

    expect(journey.stories).toEqual([
      expect.objectContaining({
        kind: 'handoff',
        start: '/handoffs/j/2026-10-23/start'
      })
    ])
  })

  it('is unreadable, with the reason, when nothing was handed over on that date', () => {
    const [journey] = buildHandoffPlan({
      journeyId: 'j',
      date: '2026-10-23',
      frozen: { error: 'No page of j was handed over on 2026-01-01' }
    })

    expect(journey.stories).toEqual([
      expect.objectContaining({
        kind: 'unreadable',
        reason: 'No page of j was handed over on 2026-01-01'
      })
    ])
  })
})

describe('the stories of a content journey', () => {
  const [journey] = planOf({ journeys: [contentJourney] })

  it('walks the journey itself from its start page', () => {
    expect(journey.stories[0]).toMatchObject({
      kind: 'standard',
      start: '/j/start'
    })
  })

  it('walks a live sample from its scenario address onward', () => {
    expect(journey.stories).toContainEqual(
      expect.objectContaining({
        kind: 'sample',
        start: '/j/years?_scenario=veteran'
      })
    )
  })

  it('pictures a sample that is not live as one page at its preview address', () => {
    expect(journey.stories).toContainEqual(
      expect.objectContaining({
        kind: 'preview',
        start: '/j/years?preview=1&variant=novice'
      })
    )
  })

  it('walks a copy variant from the journey start with that copy chosen', () => {
    expect(journey.stories).toContainEqual(
      expect.objectContaining({ kind: 'copy', start: '/j/start?copy=b' })
    )
  })

  it('features the first full walk with the journey title as its headline', () => {
    expect(journey.stories.filter((story) => story.featured)).toEqual([
      expect.objectContaining({ kind: 'standard', headline: 'A journey' })
    ])
  })

  it('gives every story a different slug', () => {
    const [twin] = planOf({
      journeys: [
        {
          ...contentJourney,
          scenarios: [scenarioPage, scenarioPage]
        }
      ]
    })

    const slugs = twin.stories.map((story) => story.slug)
    expect(new Set(slugs).size).toBe(slugs.length)
  })

  it('has as many stories beyond the standard walk as the journey has samples and copies', () => {
    const real = readContentJourneys().find(
      (candidate) => candidate.scenarios?.length
    )
    const [planned] = planOf({ journeys: [real] })

    const expected = journeyScenarios(loadJourney(real.id)).reduce(
      (count, page) => count + page.samples.length + page.copies.length,
      0
    )
    expect(planned.stories.length - 1).toBe(expected)
  })
})

describe('the journeys of a plan', () => {
  it('come in the order of the content journeys given', () => {
    const plan = planOf({
      journeys: [contentJourney, { ...contentJourney, id: 'k' }]
    })

    expect(plan.map((journey) => journey.id)).toEqual(['j', 'k'])
  })

  it('read from the repository, follow the homepage sections', () => {
    expect(readContentJourneys().map((journey) => journey.id)).toEqual(
      HOMEPAGE_CONTENT_JOURNEY_IDS
    )
  })

  it('read from the repository, are exactly the content journeys of the homepage, previous versions included', () => {
    expect(readPlan().map((journey) => journey.id)).toEqual(
      HOMEPAGE_CONTENT_JOURNEY_IDS
    )
  })

  it('are limited to the ones asked for', () => {
    const plan = planOf({
      journeys: [contentJourney, { ...contentJourney, id: 'k' }],
      only: ['k']
    })

    expect(plan.map((journey) => journey.id)).toEqual(['k'])
  })

  it('name an id asked for that no journey has', () => {
    const plan = planOf({ journeys: [contentJourney] })

    expect(unknownJourneys(plan, ['j', 'nope'])).toEqual(['nope'])
  })
})

describe('slugOf', () => {
  it('lowercases, joins words with single hyphens and trims hyphens from both ends', () => {
    expect(slugOf(' --Odd Name!-- ')).toBe('odd-name')
    expect(slugOf('design-release-2.1')).toBe('design-release-2-1')
  })
})

describe('the converted Heroku journeys', () => {
  const convertedJourneys = convertedHerokuJourneys()

  it('are each walked from their own start page, read from the repository', () => {
    const plan = readPlan()

    expect(
      convertedJourneys.map(({ journeyId }) => ({
        journeyId,
        start: plan.find(({ id }) => id === journeyId)?.stories[0].start
      }))
    ).toEqual(
      convertedJourneys.map(({ journeyId, journey }) => ({
        journeyId,
        start: `${journey.basePath}/${journey.start}`
      }))
    )
  })
})
