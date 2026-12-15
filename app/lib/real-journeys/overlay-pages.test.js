import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest'
import fs from 'node:fs'
import path from 'node:path'
import {
  ownPagesOf,
  pagesByOverlayDir,
  readOverlayPages
} from './overlay-pages'

const {
  writeOverlayFolder,
  radiosMarkdown,
  newPageEntry
} = require('../../../test-support/overlay-folder')
const { removeTempDir } = require('../../../test-support/content-folder')

const overlay = { id: 'high-risk-plants' }
const inventoryRows = [
  { id: 'commodity-type', slug: 'commodity-type' },
  { id: 'arrival-status', slug: 'arrival-status' },
  { id: 'arrival-details', slug: 'arrival-details' }
]

const headArrivalStatus = { id: 'arrival-status', slug: 'arrival-status' }

const field = (name, extra = {}) => ({
  name,
  mandatory: true,
  gateRead: false,
  controls: [name],
  ...extra
})

const takenEntry = ({ id, fields, yaml = '', record }) => ({
  id,
  yaml: `field: ${id === 'arrival-status' ? 'arrivalStatus' : 'commodityType'}\n${yaml}`,
  markdown: radiosMarkdown(
    'Your words',
    id === 'arrival-status' ? 'arrivalStatus' : 'commodityType',
    ['a', 'b']
  ),
  record: record ?? { page: { id, slug: id }, fields }
})

const dirs = []

const pagesOf = (entries) => {
  const overlaysDir = writeOverlayFolder({ set: overlay.id, entries })
  dirs.push(overlaysDir)
  return readOverlayPages({ overlay, overlaysDir, inventoryRows })
}

beforeEach(() => {
  vi.spyOn(console, 'warn').mockImplementation(() => {})
})

afterEach(() => {
  dirs.splice(0).forEach(removeTempDir)
  vi.restoreAllMocks()
})

describe('#readOverlayPages taken pages', () => {
  it('loads a taken page with its record and the words the designer wrote', () => {
    const pages = pagesOf([
      takenEntry({ id: 'arrival-status', fields: [field('arrivalStatus')] })
    ])

    expect(pages.taken.map(({ id, slug }) => [id, slug])).toEqual([
      ['arrival-status', 'arrival-status']
    ])
    expect(pages.taken[0].page.content.heading).toBe('Your words')
    expect(pages.needsPerson).toEqual([])
  })

  it('carries the stated placeholder of a required field the page no longer asks for', () => {
    const pages = pagesOf([
      takenEntry({
        id: 'arrival-status',
        yaml: 'placeholders:\n  arrivalDate: placeholder-date',
        fields: [field('arrivalStatus'), field('arrivalDate')]
      })
    ])

    expect(pages.taken[0].placeholders).toEqual({
      arrivalDate: 'placeholder-date'
    })
  })

  it('lists a page that drops a required field with no stated placeholder as needing a person', () => {
    const pages = pagesOf([
      takenEntry({
        id: 'arrival-status',
        fields: [field('arrivalStatus'), field('arrivalDate')]
      })
    ])

    expect(pages.taken).toEqual([])
    expect(pages.needsPerson).toEqual([
      {
        id: 'arrival-status',
        reason: expect.stringContaining('arrivalDate, which is required')
      }
    ])
  })

  it('lists a page that drops a gate-read field as needing a person even with a placeholder stated', () => {
    const pages = pagesOf([
      takenEntry({
        id: 'commodity-type',
        yaml: 'placeholders:\n  commodityClass: plants',
        fields: [
          field('commodityType'),
          field('commodityClass', { gateRead: true })
        ]
      })
    ])

    expect(pages.taken).toEqual([])
    expect(pages.needsPerson[0].reason).toContain(
      'commodityClass, which a gate reads'
    )
  })

  it('owns no page when the overlay has no journey file', () => {
    expect(
      readOverlayPages({
        overlay,
        overlaysDir: '/nowhere',
        inventoryRows
      })
    ).toEqual({ taken: [], added: [], needsPerson: [] })
  })
})

describe('#readOverlayPages new pages', () => {
  const newEntry = (id, after) => newPageEntry({ id, after })

  it('loads a new page after a real page, recording the real page as its head', () => {
    const pages = pagesOf([newEntry('extra-question', 'arrival-status')])

    expect(pages.added).toEqual([
      expect.objectContaining({
        id: 'extra-question',
        after: 'arrival-status',
        afterSlug: 'arrival-status',
        headRealPage: { id: 'arrival-status', slug: 'arrival-status' }
      })
    ])
  })

  it('loads a new page after an earlier new page, recording the new page it follows, no real slug and the real page at the head of the chain', () => {
    const pages = pagesOf([
      newEntry('first-extra', 'arrival-status'),
      newEntry('second-extra', 'first-extra'),
      newEntry('third-extra', 'second-extra')
    ])

    expect(
      pages.added.map(({ id, after, headRealPage, ...rest }) => [
        id,
        after,
        'afterSlug' in rest,
        headRealPage
      ])
    ).toEqual([
      ['first-extra', 'arrival-status', true, headArrivalStatus],
      ['second-extra', 'first-extra', false, headArrivalStatus],
      ['third-extra', 'second-extra', false, headArrivalStatus]
    ])
  })

  it('lists a new page whose after is not a real page as needing a person', () => {
    const pages = pagesOf([newEntry('extra-question', 'made-up')])

    expect(pages.added).toEqual([])
    expect(pages.needsPerson[0].reason).toContain('made-up is not a page')
  })

  it('lists a new page whose after is a new page placed later as needing a person', () => {
    const pages = pagesOf([
      newEntry('second-extra', 'first-extra'),
      newEntry('first-extra', 'arrival-status')
    ])

    expect(pages.added.map(({ id }) => id)).toEqual(['first-extra'])
    expect(pages.needsPerson).toEqual([
      {
        id: 'second-extra',
        reason:
          'its after page first-extra is not a page of the real journey or a new page placed earlier'
      }
    ])
  })

  it('lists a new page after a refused new page as needing a person', () => {
    const pages = pagesOf([
      newEntry('first-extra', 'made-up'),
      newEntry('second-extra', 'first-extra')
    ])

    expect(pages.needsPerson.map(({ id, reason }) => [id, reason])).toEqual([
      [
        'first-extra',
        'its after page made-up is not a page of the real journey or a new page placed earlier'
      ],
      [
        'second-extra',
        'its after page first-extra is a new page that needs a person'
      ]
    ])
  })

  it('lists a new page whose id is a real slug as needing a person', () => {
    const pages = pagesOf([newEntry('arrival-details', 'arrival-status')])

    expect(pages.needsPerson[0].reason).toContain('id of a real page')
  })

  it('lists a second new page after the same page as needing a person', () => {
    const pages = pagesOf([
      newEntry('first-extra', 'arrival-status'),
      newEntry('second-extra', 'arrival-status')
    ])

    expect(pages.added.map(({ id }) => id)).toEqual(['first-extra'])
    expect(pages.needsPerson[0].reason).toContain('already follows')
  })

  it('lists a second new page after the same new page as needing a person', () => {
    const pages = pagesOf([
      newEntry('first-extra', 'arrival-status'),
      newEntry('second-extra', 'first-extra'),
      newEntry('third-extra', 'first-extra')
    ])

    expect(pages.added.map(({ id }) => id)).toEqual([
      'first-extra',
      'second-extra'
    ])
    expect(pages.needsPerson[0].reason).toBe(
      'another new page already follows first-extra'
    )
  })
})

describe('#readOverlayPages shown names', () => {
  const customEntry = (view) => ({
    id: 'arrival-status',
    yaml: 'type: custom\ntemplate: high-risk-plants/views/arrival-status\nlinks: []',
    markdown:
      '---\ntype: custom\ntext: {}\nbutton: Continue\n---\n\n# Custom\n',
    record: {
      page: { id: 'arrival-status', slug: 'arrival-status' },
      fields: [field('arrivalStatus')]
    },
    view
  })

  it('reads the control names a custom template renders, with the real field among them', () => {
    const pages = pagesOf([
      customEntry(
        '{{ govukRadios({ name: "arrivalStatus" }) }}{{ govukInput({ name: "note" }) }}<input name="extra">'
      )
    ])

    expect(pages.taken[0].shownNames).toEqual([
      'arrivalStatus',
      'note',
      'extra'
    ])
  })

  it('lists a custom page whose template drops a required real field as needing a person', () => {
    const pages = pagesOf([customEntry('{{ govukInput({ name: "note" }) }}')])

    expect(pages.needsPerson[0].reason).toContain(
      'arrivalStatus, which is required'
    )
  })

  it('gives a page of one field that field as its shown name', () => {
    const pages = pagesOf([
      takenEntry({ id: 'arrival-status', fields: [field('arrivalStatus')] })
    ])

    expect(pages.taken[0].shownNames).toEqual(['arrivalStatus'])
  })
})

describe('#ownPagesOf', () => {
  it('owns no page, and does not throw, when journey.yaml is present and the inventory is missing', () => {
    const overlaysDir = writeOverlayFolder({
      set: overlay.id,
      entries: [
        takenEntry({ id: 'arrival-status', fields: [field('arrivalStatus')] })
      ]
    })
    dirs.push(overlaysDir)

    expect(
      ownPagesOf({
        ...overlay,
        overlaysDir,
        inventoryFile: path.join(overlaysDir, 'missing.json')
      })
    ).toEqual({ taken: [], added: [], needsPerson: [] })
  })
})

describe('#readOverlayPages cache', () => {
  const recordFileOf = (overlaysDir) =>
    path.join(overlaysDir, overlay.id, 'taken', 'arrival-status.json')

  it('reads an edited base record again when its folder is unchanged, and keeps one cache entry for the overlay', () => {
    const overlaysDir = writeOverlayFolder({
      set: overlay.id,
      entries: [
        takenEntry({ id: 'arrival-status', fields: [field('arrivalStatus')] })
      ]
    })
    dirs.push(overlaysDir)
    const first = readOverlayPages({ overlay, overlaysDir, inventoryRows })
    const recordFile = recordFileOf(overlaysDir)
    fs.writeFileSync(
      recordFile,
      JSON.stringify({
        page: { id: 'arrival-status', slug: 'arrival-status' },
        fields: [field('arrivalStatus'), field('arrivalDate')]
      })
    )
    const later = new Date(Date.now() + 60000)
    fs.utimesSync(recordFile, later, later)

    const second = readOverlayPages({ overlay, overlaysDir, inventoryRows })

    expect(first.taken).toHaveLength(1)
    expect(second.taken).toEqual([])
    expect(second.needsPerson[0].reason).toContain(
      'arrivalDate, which is required'
    )
    expect(
      pagesByOverlayDir.get(path.join(overlaysDir, overlay.id)).pages
    ).toBe(second)
  })

  it('returns the same pages while no file it reads has changed', () => {
    const overlaysDir = writeOverlayFolder({
      set: overlay.id,
      entries: [
        takenEntry({ id: 'arrival-status', fields: [field('arrivalStatus')] })
      ]
    })
    dirs.push(overlaysDir)

    expect(readOverlayPages({ overlay, overlaysDir, inventoryRows })).toBe(
      readOverlayPages({ overlay, overlaysDir, inventoryRows })
    )
  })
})
