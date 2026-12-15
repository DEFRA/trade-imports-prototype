import { describe, it, expect, afterEach, vi } from 'vitest'

const fs = require('fs')
const path = require('path')
const { trackTempDirs } = require('../../../test-support/content-folder')
const {
  radiosMarkdown,
  newPageEntry,
  arrivalStatusRecord,
  takenFormWithNote,
  requirementsCitingReq1,
  overlayWithPages
} = require('../../../test-support/overlay-folder')
const { prototypeOnlyOf } = require('./prototype-only')

const temp = trackTempDirs()

const takenRadios = ({ options, shown = ['already-arrived'] } = {}) => ({
  id: 'arrival-status',
  yaml: 'field: arrivalStatus',
  markdown: radiosMarkdown('Heading', 'arrivalStatus', shown),
  record: arrivalStatusRecord(options)
})

const newPage = () =>
  newPageEntry({
    id: 'extra-question',
    field: 'extraQuestion',
    after: 'arrival-status'
  })

const overlayOf = (entries, files = {}) =>
  overlayWithPages({ temp, entries, files })

const requirements = requirementsCitingReq1()

afterEach(() => {
  temp.removeAll()
  vi.restoreAllMocks()
})

describe('#prototypeOnlyOf', () => {
  it('lists a taken page extra question as needing engineering, citing the requirement ids of the page', () => {
    const overlay = overlayOf([takenFormWithNote()], {
      'requirements.json': requirements
    })

    const { notBuiltYet } = prototypeOnlyOf(overlay)

    expect(notBuiltYet).toEqual([
      expect.objectContaining({
        pageId: 'arrival-status',
        name: 'note',
        requirements: [{ id: 'req-1', title: 'Arrival' }],
        check: expect.stringMatching(/^Needs engineering:/)
      })
    ])
  })

  it('lists an option the real field does not offer', () => {
    const overlay = overlayOf([
      takenRadios({
        options: ['already-arrived'],
        shown: ['already-arrived', 'maybe']
      })
    ])

    const { notBuiltYet } = prototypeOnlyOf(overlay)

    expect(notBuiltYet.map(({ kind, name }) => [kind, name])).toEqual([
      ['option', 'maybe']
    ])
  })

  it('lists a new page field citing the requirement ids of its after page', () => {
    const overlay = overlayOf([newPage()], {
      'requirements.json': requirements
    })

    const { notBuiltYet } = prototypeOnlyOf(overlay)

    expect(notBuiltYet).toEqual([
      expect.objectContaining({
        pageId: 'extra-question',
        name: 'extraQuestion',
        requirements: [{ id: 'req-1', title: 'Arrival' }]
      })
    ])
  })

  it('lists a chained new page field citing the requirement ids of the real page at the head of its chain', () => {
    const overlay = overlayOf(
      [
        newPage(),
        newPageEntry({ id: 'second-extra', after: 'extra-question' })
      ],
      { 'requirements.json': requirements }
    )

    const { notBuiltYet } = prototypeOnlyOf(overlay)

    expect(
      notBuiltYet.map(({ pageId, requirements: ids }) => [pageId, ids])
    ).toEqual([
      ['extra-question', [{ id: 'req-1', title: 'Arrival' }]],
      ['second-extra', [{ id: 'req-1', title: 'Arrival' }]]
    ])
  })

  it('records no requirement ids for a page that has none', () => {
    const overlay = overlayOf([takenFormWithNote()])

    const [item] = prototypeOnlyOf(overlay).notBuiltYet

    expect(item.requirements).toEqual([])
  })

  it('moves a field a pin bump found built differently out of not built yet while the page holds it', () => {
    const overlay = overlayOf([takenFormWithNote()], {
      'pin-bump.json': {
        builtDifferently: [
          {
            page: 'arrival-status',
            fields: ['note'],
            reason: 'The real page changed.'
          }
        ]
      }
    })

    const result = prototypeOnlyOf(overlay)

    expect(result.notBuiltYet).toEqual([])
    expect(result.builtDifferently).toEqual([
      expect.objectContaining({ page: 'arrival-status', fields: ['note'] })
    ])
  })

  it('lists nothing once the page is let go', () => {
    const overlay = overlayOf([takenFormWithNote()], {
      'pin-bump.json': {
        builtDifferently: [
          { page: 'arrival-status', fields: ['note'], reason: 'Changed.' }
        ]
      }
    })
    fs.rmSync(path.join(overlay.overlaysDir, overlay.id, 'journey.yaml'))

    expect(prototypeOnlyOf(overlay)).toEqual({
      notBuiltYet: [],
      builtDifferently: []
    })
  })
})
