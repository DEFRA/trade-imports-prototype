import { describe, it, expect } from 'vitest'

const {
  SECTIONS,
  STATUSES,
  getJourneys,
  groupJourneysIntoSections,
  normaliseEntry
} = require('./journeys')
const { loadJourney } = require('../../lib/journey-engine/loader')

const families = [
  { id: 'live', label: 'Live', versioned: true },
  { id: 'other', label: 'Other', versioned: false }
]

const card = (id, status, extra = {}) => ({
  id,
  status,
  family: 'other',
  ...extra
})

const sectionIdsOf = (journeys) =>
  groupJourneysIntoSections(journeys, families).map((section) => section.id)

describe('#groupJourneysIntoSections', () => {
  it('puts each status in the section the status table gives it, in the sections order', () => {
    const journeys = Object.keys(STATUSES).map((status) => card(status, status))

    const sections = groupJourneysIntoSections(journeys, families)

    expect(sections.map((section) => section.id)).toEqual(
      SECTIONS.map((section) => section.id)
    )
    for (const section of sections) {
      expect(section.cards.map((item) => item.status).sort()).toEqual(
        Object.keys(STATUSES)
          .filter((status) => STATUSES[status].section === section.id)
          .sort()
      )
    }
  })

  it('keeps a tested card beside a testing card', () => {
    const sections = groupJourneysIntoSections(
      [card('a', 'testing'), card('b', 'tested')],
      families
    )

    expect(sections).toHaveLength(1)
    expect(sections[0].cards.map((item) => item.id)).toEqual(['a', 'b'])
  })

  it('places in-progress and error in the first section and spike in experimental', () => {
    expect(
      sectionIdsOf([card('a', 'in-progress'), card('b', 'error')])
    ).toEqual(['latest-design'])
    expect(sectionIdsOf([card('c', 'spike')])).toEqual(['experimental'])
  })

  it('shows an error card first in its section', () => {
    const [section] = groupJourneysIntoSections(
      [card('a', 'in-progress'), card('b', 'error')],
      families
    )

    expect(section.cards.map((item) => item.id)).toEqual(['b', 'a'])
  })

  it('leaves out a section with no card', () => {
    expect(sectionIdsOf([card('a', 'in-production')])).toEqual(['build'])
  })

  it('folds a versioned family older versions under its latest card', () => {
    const [section] = groupJourneysIntoSections(
      [
        card('v1', 'in-production', { family: 'live', version: 1 }),
        card('v2', 'in-production', { family: 'live', version: 2 })
      ],
      families
    )

    expect(section.cards.map((item) => item.id)).toEqual(['v2'])
    expect(section.cards[0].previous.map((item) => item.id)).toEqual(['v1'])
  })

  it('gives each card the tag text and colour of its status', () => {
    const [section] = groupJourneysIntoSections(
      [card('a', 'experimental')],
      families
    )

    expect(section.cards[0].tag).toEqual({
      text: STATUSES.experimental.text,
      colour: STATUSES.experimental.colour
    })
  })
})

describe('#normaliseEntry', () => {
  it.each(['constructor', 'toString', 'not-a-status'])(
    'gives an entry with the status %s the in-progress status',
    (status) => {
      expect(normaliseEntry({ id: 'a', status }, 'legacy').status).toBe(
        'in-progress'
      )
    }
  )

  it('keeps an entry status that the status table has', () => {
    expect(
      normaliseEntry({ id: 'a', status: 'experimental' }, 'legacy').status
    ).toBe('experimental')
  })
})

describe('#getJourneys entry address of a content journey', () => {
  const cardOf = (id) => getJourneys().find((journey) => journey.id === id)

  it('opens the entry path its homepage block sets', () => {
    const journey = loadJourney('live-animals-research-round-2')

    expect(cardOf(journey.id).entryUrl).toBe(
      `${journey.basePath}${journey.homepage.entryPath}`
    )
  })

  it('opens its start page when its homepage block sets no entry path', () => {
    const journey = loadJourney('import-notification')

    expect(journey.homepage.entryPath).toBeUndefined()
    expect(cardOf(journey.id).entryUrl).toBe(
      `${journey.basePath}/${journey.start}`
    )
  })
})

describe('#normaliseEntry for a snapshot journey', () => {
  const snapshotSource = {
    frontend: 'plants',
    commit: 'abcdef0123456789',
    shortCommit: 'abcdef0',
    copiedFrom: null
  }

  it('gives the card the source the record names', () => {
    expect(
      normaliseEntry({ id: 'plants' }, 'content', { snapshotSource })
        .snapshotSource
    ).toEqual(snapshotSource)
  })

  it('gives a card with no record no source', () => {
    expect(normaliseEntry({ id: 'juggling' }, 'content').snapshotSource).toBe(
      null
    )
  })
})
