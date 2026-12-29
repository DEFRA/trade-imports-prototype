import { describe, expect, it } from 'vitest'

const {
  buildPlan,
  buildComparisonPlan,
  buildHandoffPlan,
  pairsToCompare,
  readContentJourneys,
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

const heroku = {
  version: 'release-2',
  basePath: '/release-2',
  startPath: 'start-here'
}

const planOf = (inputs) => buildPlan({ journeys: [], heroku: null, ...inputs })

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

describe('the journeys of a plan', () => {
  it('come in the order of the homepage sections, then Heroku', () => {
    const plan = planOf({
      journeys: [contentJourney, { ...contentJourney, id: 'k' }],
      heroku
    })

    expect(plan.map((journey) => journey.id)).toEqual(['j', 'k', 'heroku'])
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

describe('slugOf', () => {
  it('lowercases, joins words with single hyphens and trims hyphens from both ends', () => {
    expect(slugOf(' --Odd Name!-- ')).toBe('odd-name')
    expect(slugOf('design-release-2.1')).toBe('design-release-2-1')
  })
})

describe('the comparison plan', () => {
  const pair = {
    id: 'notification',
    walks: [
      {
        name: 'Standard walk',
        liftedStart: '/lifted/start',
        convertedStart: '/converted/start',
        answers: { 'import-reason': 'internal-market' }
      },
      {
        name: 'Postcode lookup',
        liftedStart: '/lifted/find-address',
        convertedStart: '/converted/find-address',
        answers: { 'address-type': 'business' },
        postcodes: ['SW1A 2AA', 'BT1 1AA']
      }
    ]
  }

  it('gives one story for a walk and one for each postcode of a walk, in order', () => {
    const [journey] = buildComparisonPlan([pair])

    expect(journey.id).toBe('notification')
    expect(journey.stories.map(({ slug }) => slug)).toEqual([
      'standard-walk',
      'postcode-lookup-postcode-sw1a-2aa',
      'postcode-lookup-postcode-bt1-1aa'
    ])
  })

  it('compares only the named pair when one is named, and every pair when none is', () => {
    const otherPair = { id: 'dashboard', walks: pair.walks }

    expect([
      pairsToCompare([pair, otherPair], 'dashboard').map(({ id }) => id),
      pairsToCompare([pair, otherPair], null).map(({ id }) => id)
    ]).toEqual([['dashboard'], ['notification', 'dashboard']])
  })

  it('gives both sides their start paths and the same answers', () => {
    const [journey] = buildComparisonPlan([pair])

    expect(journey.stories[0]).toMatchObject({
      kind: 'comparison',
      walk: 'Standard walk',
      postcode: null,
      lifted: { start: '/lifted/start' },
      converted: { start: '/converted/start' },
      answers: { 'import-reason': 'internal-market' }
    })
  })

  it('gives each side the path its walk ends at, when the walk names one', () => {
    const [journey] = buildComparisonPlan([
      {
        id: 'notification',
        walks: [
          {
            name: 'Dead end',
            liftedStart: '/lifted/questions',
            convertedStart: '/converted/questions',
            liftedEnd: '/lifted/answers',
            convertedEnd: '/converted/answers'
          }
        ]
      }
    ])

    expect(journey.stories[0]).toMatchObject({
      lifted: { start: '/lifted/questions', end: '/lifted/answers' },
      converted: { start: '/converted/questions', end: '/converted/answers' }
    })
  })

  it('gives each side its own set-up walk with the set-up answers, and the link to follow', () => {
    const [journey] = buildComparisonPlan([
      {
        id: 'notification',
        walks: [
          {
            name: 'Deleting a document',
            liftedStart: '/lifted/documents',
            convertedStart: '/converted/documents',
            follow: 'Remove',
            setUp: {
              liftedStart: '/lifted/documents',
              liftedEnd: '/lifted/addresses',
              convertedStart: '/converted/documents',
              convertedEnd: '/converted/addresses',
              answers: { documentReference: 'DOC-001' }
            }
          }
        ]
      }
    ])

    expect(journey.stories[0]).toMatchObject({
      lifted: {
        start: '/lifted/documents',
        follow: 'Remove',
        setUp: {
          start: '/lifted/documents',
          end: '/lifted/addresses',
          answers: { documentReference: 'DOC-001' }
        }
      },
      converted: {
        start: '/converted/documents',
        follow: 'Remove',
        setUp: {
          start: '/converted/documents',
          end: '/converted/addresses',
          answers: { documentReference: 'DOC-001' }
        }
      }
    })
  })

  it('gives both sides the button the walk presses', () => {
    const [journey] = buildComparisonPlan([
      {
        id: 'notification',
        walks: [
          {
            name: 'Saving and returning',
            liftedStart: '/lifted/address',
            convertedStart: '/converted/address',
            press: 'Save and return'
          }
        ]
      }
    ])

    expect(journey.stories[0].lifted.pressButtonText).toBe('Save and return')
    expect(journey.stories[0].converted.pressButtonText).toBe('Save and return')
  })

  it('gives a side no set-up walk and no link to follow when the walk names neither', () => {
    const [journey] = buildComparisonPlan([pair])

    expect(journey.stories[0].lifted.setUp).toBeUndefined()
    expect(journey.stories[0].converted.follow).toBeUndefined()
  })

  it('answers the postcode field with the walk postcode on both sides of each postcode story', () => {
    const [journey] = buildComparisonPlan([pair])

    expect(
      journey.stories
        .slice(1)
        .map(({ postcode, answers }) => ({ postcode, answers }))
    ).toEqual([
      {
        postcode: 'SW1A 2AA',
        answers: { 'address-type': 'business', postcode: 'SW1A 2AA' }
      },
      {
        postcode: 'BT1 1AA',
        answers: { 'address-type': 'business', postcode: 'BT1 1AA' }
      }
    ])
  })

  it('answers the postcode under the field the walk names, and not under postcode', () => {
    const [journey] = buildComparisonPlan([
      {
        id: 'notification',
        walks: [
          {
            name: 'Importer lookup',
            liftedStart: '/lifted/importer',
            convertedStart: '/converted/importer',
            postcodeField: 'importerPostcode',
            postcodes: ['SW1A 1AA']
          }
        ]
      }
    ])

    const [{ answers }] = journey.stories
    expect(answers).toEqual({ importerPostcode: 'SW1A 1AA' })
    expect(answers).not.toHaveProperty('postcode')
  })

  it('gives exactly one story with no postcode for a walk whose postcodes are an empty list', () => {
    const [journey] = buildComparisonPlan([
      {
        id: 'notification',
        walks: [
          {
            name: 'Standard walk',
            liftedStart: '/lifted/start',
            convertedStart: '/converted/start',
            postcodes: []
          }
        ]
      }
    ])

    expect(journey.stories.map(({ postcode }) => postcode)).toEqual([null])
  })
})

describe('the converted Heroku journeys that start at a content page', () => {
  it.each([
    ['heroku-intro', '/heroku-intro/index'],
    ['heroku-pages', '/heroku-pages/index'],
    [
      'heroku-first-notification',
      '/heroku-first-notification/origin-of-the-import'
    ]
  ])(
    'are walked from their start page as content journeys: %s',
    (journeyId, startAddress) => {
      const journey = readContentJourneys().find(({ id }) => id === journeyId)

      expect(journey.startAddress).toBe(startAddress)
      expect(planOf({ journeys: [journey] })[0].stories[0].start).toBe(
        startAddress
      )
    }
  )
})
