import { describe, expect, it } from 'vitest'

const {
  buildPlan,
  buildHandoffPlan,
  readContentJourneys,
  scenariosOfExample,
  slugOf,
  unknownJourneys
} = require('./plan')
const {
  getJourneys,
  groupJourneysIntoSections
} = require('../../app/config/shared/journeys')
const {
  journeyScenarios,
  loadJourney
} = require('../../app/lib/journey-engine')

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

const plantsOverlay = {
  id: 'high-risk-plants',
  title: 'high-risk-plants',
  set: 'high-risk-plants',
  pin: 'a'.repeat(40),
  exampleCommit: 'b'.repeat(40),
  scenarios: [
    { name: 'Spruce from Germany', answers: {}, steps: [] },
    { name: 'Seed potatoes', answers: {}, steps: [] }
  ],
  smokeFile: 'fit/journey-smoke.fit.spec.js'
}

const heroku = {
  version: 'release-2',
  basePath: '/release-2',
  startPath: 'start-here'
}

const planOf = (inputs) =>
  buildPlan({ journeys: [], heroku: null, overlays: [], ...inputs })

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

describe('the story of the latest Heroku version', () => {
  it('starts at the start path recorded for that version', () => {
    const [journey] = planOf({ heroku })

    expect(journey.stories).toEqual([
      expect.objectContaining({
        kind: 'heroku',
        version: 'release-2',
        start: '/release-2/start-here'
      })
    ])
  })

  it('fails with the reason when no start path is recorded for the version', () => {
    const [journey] = planOf({
      heroku: { unreadable: 'heroku.json has no start path for release-2' }
    })

    expect(journey.stories).toEqual([
      expect.objectContaining({
        kind: 'unreadable',
        reason: 'heroku.json has no start path for release-2'
      })
    ])
  })
})

describe('the stories of a set on the base', () => {
  it('has one story for each scenario of the example notification and one for the smoke', () => {
    const [journey] = planOf({ overlays: [plantsOverlay] })

    expect(journey.stories.map(({ kind, name }) => [kind, name])).toEqual([
      ['base', 'Spruce from Germany'],
      ['base', 'Seed potatoes'],
      ['smoke', 'The real journey smoke']
    ])
  })

  it('has no smoke story for a set with no smoke file', () => {
    const [journey] = planOf({
      overlays: [{ ...plantsOverlay, smokeFile: undefined }]
    })

    expect(journey.stories.map(({ kind }) => kind)).toEqual(['base', 'base'])
  })

  it('records the pin of the overlay and the commit the example was read at', () => {
    const [journey] = planOf({ overlays: [plantsOverlay] })

    expect(journey.stories[0].pins).toEqual({
      overlay: 'a'.repeat(40),
      example: 'b'.repeat(40)
    })
  })

  it('fails with the reason when the example notification cannot be read', () => {
    const [journey] = planOf({
      overlays: [
        {
          id: 'germinal-products',
          title: 'germinal-products',
          unreadable: 'no example notification'
        }
      ]
    })

    expect(journey.stories).toEqual([
      expect.objectContaining({
        kind: 'unreadable',
        reason: 'no example notification'
      })
    ])
  })
})

describe('the journeys of a plan', () => {
  it('come in the order of the homepage sections, then Heroku, then the sets on the base', () => {
    const plan = planOf({
      journeys: [contentJourney, { ...contentJourney, id: 'k' }],
      heroku,
      overlays: [plantsOverlay]
    })

    expect(plan.map((journey) => journey.id)).toEqual([
      'j',
      'k',
      'heroku',
      'high-risk-plants'
    ])
  })

  it('read from the repository, follow the homepage sections', () => {
    const homepageOrder = groupJourneysIntoSections(getJourneys())
      .flatMap((section) => section.cards)
      .flatMap((card) => [card, ...card.previous])
      .filter((card) => card.source === 'content')
      .map((card) => card.id)

    expect(readContentJourneys().map((journey) => journey.id)).toEqual(
      homepageOrder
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

describe('the scenarios of an example notification', () => {
  it('is one scenario when the example holds one set of values', () => {
    expect(scenariosOfExample({ values: { a: 1 } })).toEqual([
      { name: 'The example notification', answers: { a: 1 }, steps: [] }
    ])
  })

  it('is one scenario for each use case, answered by every step merged', () => {
    const steps = [
      { slug: 'one', fields: { a: 1 } },
      { slug: 'two', fields: { b: 2 } }
    ]

    expect(
      scenariosOfExample({ seeds: { useCase: 'Seed potatoes', steps } })
    ).toEqual([{ name: 'Seed potatoes', answers: { a: 1, b: 2 }, steps }])
  })
})

describe('slugOf', () => {
  it('lowercases, joins words with single hyphens and trims hyphens from both ends', () => {
    expect(slugOf(' --Odd Name!-- ')).toBe('odd-name')
    expect(slugOf('design-release-2.1')).toBe('design-release-2-1')
  })
})
