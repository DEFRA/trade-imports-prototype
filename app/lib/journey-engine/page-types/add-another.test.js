import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import {
  loadJourneyAroundPage,
  removeLoadedJourneys
} from '../../../../test-support/content-folder'
import { validatePage } from '../validation'
import { getEdges } from '../flow'
import { firstMatch } from '../expressions'
import { renderContent } from '../router'
import {
  beforeValidation,
  claimWrite,
  afterWrite,
  loadRedirect,
  modelEntries
} from './index'

const LIST_PAGE = (extra = '') => `---
type: add-another
question: Another one?
summary: '{{ item.name }}'
options:
  - label: Yes
    value: 'yes'
  - label: No
    value: 'no'
text:
  change: Change
  remove: Remove
errors:
  required: Say yes or no
  tooFew: Add at least one
${extra}---

# Things
`

const ITEM_PAGE = `---
type: form
fields:
  - name: name
    label: Name
---

# Add a thing
`

describe('add-another page type', () => {
  function load({
    list = ['item: item', 'field: more', 'min: 1', 'max: 2'],
    listMarkdown = LIST_PAGE(),
    itemEntry = ['sessionKey: things'],
    itemMarkdown = ITEM_PAGE,
    journeyText = {}
  } = {}) {
    return loadJourneyAroundPage('lists', {
      entry: list,
      journeyText,
      markdown: listMarkdown,
      extraEntries: ['  - id: item', ...itemEntry.map((line) => `    ${line}`)],
      extraPages: { item: itemMarkdown }
    })
  }

  function contextFor(
    journey,
    page,
    { data = {}, body = {}, query = {} } = {}
  ) {
    return { journey, page, data, body, query }
  }

  beforeEach(() => {
    vi.spyOn(console, 'warn').mockImplementation(() => {})
  })

  afterEach(() => {
    vi.restoreAllMocks()
    removeLoadedJourneys()
  })

  describe('what the loader refuses', () => {
    it.each([
      [
        'a missing item page',
        { list: ['field: more', 'min: 1', 'max: 2'] },
        /pages\.under-test: add-another pages need an 'item' page id/
      ],
      [
        'an unknown item page',
        { list: ['item: nowhere', 'field: more', 'min: 1', 'max: 2'] },
        /pages\.under-test: unknown item page 'nowhere'/
      ],
      [
        'an item page that is not a form page',
        { itemMarkdown: '---\ntype: content\n---\n\n# Item\n' },
        /pages\.under-test: item page 'item' must be a 'form' page, not 'content'/
      ],
      [
        'an item page with remember: false',
        { itemEntry: ['sessionKey: things', 'remember: false'] },
        /pages\.under-test: item page 'item' needs a 'sessionKey'/
      ],
      [
        'a missing smallest number',
        { list: ['item: item', 'field: more', 'max: 2'] },
        /pages\.under-test: add-another pages need 'min'/
      ],
      [
        'a smallest number that is not whole',
        { list: ['item: item', 'field: more', 'min: 1.5', 'max: 2'] },
        /pages\.under-test: add-another pages need 'min'/
      ],
      [
        'a largest number below zero',
        { list: ['item: item', 'field: more', 'min: 0', 'max: -1'] },
        /pages\.under-test: add-another pages need 'max'/
      ],
      [
        'a smallest number above the largest',
        { list: ['item: item', 'field: more', 'min: 3', 'max: 2'] },
        /pages\.under-test: 'min' is above 'max'/
      ],
      [
        'a missing summary',
        {
          listMarkdown: LIST_PAGE().replace("summary: '{{ item.name }}'\n", '')
        },
        /pages\.under-test: needs 'summary' in the page file/
      ],
      [
        'a missing question',
        { listMarkdown: LIST_PAGE().replace('question: Another one?\n', '') },
        /pages\.under-test: needs 'question' in the page file/
      ],
      [
        'a missing change text',
        { listMarkdown: LIST_PAGE().replace('  change: Change\n', '') },
        /pages\.under-test: needs text 'change' in the page file/
      ],
      [
        'a missing remove text',
        { listMarkdown: LIST_PAGE().replace('  remove: Remove\n', '') },
        /pages\.under-test: needs text 'remove' in the page file/
      ],
      [
        'options without yes',
        { listMarkdown: LIST_PAGE().replace("value: 'yes'", "value: 'maybe'") },
        /pages\.under-test: needs options with the values 'yes' and 'no'/
      ],
      [
        'options without no',
        { listMarkdown: LIST_PAGE().replace("value: 'no'", "value: 'never'") },
        /pages\.under-test: needs options with the values 'yes' and 'no'/
      ]
    ])('refuses %s', (_case, options, message) => {
      expect(() => load(options)).toThrow(message)
    })

    it('loads a list whose change and remove text come only from the journey text', () => {
      const withoutPageText = LIST_PAGE()
        .replace('  change: Change\n', '')
        .replace('  remove: Remove\n', '')
        .replace('text:\n', '')

      const list = load({
        listMarkdown: withoutPageText,
        journeyText: { change: 'Change item', remove: 'Remove item' }
      }).byId.get('under-test')

      expect(list.content.text).toEqual({
        change: 'Change item',
        remove: 'Remove item'
      })
    })

    it('refuses a list with no change or remove text in the page file or the journey text', () => {
      expect(() =>
        load({
          listMarkdown: LIST_PAGE()
            .replace('  change: Change\n', '')
            .replace('  remove: Remove\n', ''),
          journeyText: { unrelated: 'Words' }
        })
      ).toThrow(/pages\.under-test: needs text 'change' in the page file/)
    })

    it('loads a journey whose item page declares its session key', () => {
      expect(load().byId.get('under-test').itemPage).toBe('item')
    })

    it('loads a list that may be empty', () => {
      const list = load({
        list: ['item: item', 'field: more', 'min: 0', 'max: 2']
      }).byId.get('under-test')

      expect([list.min, list.max]).toEqual([0, 2])
    })

    it('links the list page to the item page with the label of its yes option, keeping a declared link', () => {
      const journey = load({
        list: [
          'item: item',
          'field: more',
          'min: 1',
          'max: 2',
          'links:',
          '  - goto: summary',
          '    text: Skip'
        ],
        listMarkdown: LIST_PAGE().replace(
          'label: Yes',
          'label: Yes, add another'
        )
      })

      expect(journey.byId.get('under-test').links).toEqual([
        { goto: 'summary', text: 'Skip' },
        { goto: 'item', text: 'Yes, add another' }
      ])
    })
  })

  describe('the item page', () => {
    it('goes back to the list page and continues to it, with an edge to show it', () => {
      const journey = load()
      const item = journey.byId.get('item')

      expect(item.back).toBe('under-test')
      expect(firstMatch(item.next, { data: {} }).goto).toBe('under-test')
      expect(getEdges(journey)).toContainEqual({
        fromId: 'item',
        toId: 'under-test',
        label: '',
        kind: 'next'
      })
    })
  })

  describe('storing the items', () => {
    function submit(journey, { data, body = {} }) {
      const item = journey.byId.get('item')
      const ctx = contextFor(journey, item, { data, body })
      claimWrite(item, ctx, validatePage(item, { name: 'New', ...body }))
      return ctx.data.things
    }

    it('appends a new item', () => {
      const journey = load()

      expect(submit(journey, { data: { things: [{ name: 'A' }] } })).toEqual([
        { name: 'A' },
        { name: 'New' }
      ])
    })

    it('replaces the item at a position', () => {
      const journey = load()

      expect(
        submit(journey, {
          data: { things: [{ name: 'A' }, { name: 'B' }] },
          body: { _item: '0' }
        })
      ).toEqual([{ name: 'New' }, { name: 'B' }])
    })

    it('never takes the list past its largest number', () => {
      const journey = load()
      const full = [{ name: 'A' }, { name: 'B' }]

      expect(submit(journey, { data: { things: full } })).toEqual(full)
    })
  })

  describe('the redirects', () => {
    it('yes goes to the item page', () => {
      const list = load().byId.get('under-test')

      expect(afterWrite(list, { value: 'yes' })).toBe('item')
    })

    it('no goes nowhere', () => {
      const list = load().byId.get('under-test')

      expect(afterWrite(list, { value: 'no' })).toBeUndefined()
    })

    it('an item submit goes nowhere', () => {
      const item = load().byId.get('item')

      expect(afterWrite(item, { value: { name: 'x' } })).toBeUndefined()
    })

    it('refuses an item post past the end of the list and leaves the list as it was', () => {
      const journey = load()
      const item = journey.byId.get('item')
      const stored = [{ name: 'A' }]
      const ctx = contextFor(journey, item, {
        data: { things: [...stored] },
        body: { _item: '5' }
      })

      expect(beforeValidation(item, ctx)).toBe('under-test')
      expect(ctx.data.things).toEqual(stored)
    })

    it('removes exactly the item at the position and goes back to the list page', () => {
      const journey = load()
      const list = journey.byId.get('under-test')
      const ctx = contextFor(journey, list, {
        data: { things: [{ name: 'A' }, { name: 'B' }, { name: 'C' }] },
        body: { _remove: '1' }
      })

      expect(beforeValidation(list, ctx)).toBe('under-test')
      expect(ctx.data.things).toEqual([{ name: 'A' }, { name: 'C' }])
    })

    it('sends an item page opened past the end of the list to the list page', () => {
      const journey = load()
      const item = journey.byId.get('item')
      const ctx = contextFor(journey, item, {
        data: { things: [{ name: 'A' }] },
        query: { _item: '3' }
      })

      expect(loadRedirect(item, ctx)).toBe('under-test')
    })
  })

  describe('the item page opened at a position', () => {
    it("holds that item's stored answers keyed by field name", () => {
      const journey = load()
      const item = journey.byId.get('item')
      const ctx = contextFor(journey, item, {
        data: { things: [{ name: 'A' }, { name: 'B' }] },
        query: { _item: '1' }
      })

      expect(modelEntries(item, ctx)).toEqual({
        values: { name: 'B' },
        itemPosition: 1,
        itemPositionKey: '_item'
      })
    })
  })

  describe('the question', () => {
    const journey = () => load()
    const list = () => journey().byId.get('under-test')

    it('refuses no below the smallest number with the page file message', () => {
      expect(
        validatePage(list(), { more: 'no' }, undefined, undefined, {})
      ).toEqual({ ok: false, error: 'Add at least one' })
    })

    it('accepts no at the smallest number', () => {
      expect(
        validatePage(list(), { more: 'no' }, undefined, undefined, {
          things: [{ name: 'A' }]
        }).ok
      ).toBe(true)
    })

    it('is not asked at the largest number', () => {
      const answers = { things: [{ name: 'A' }, { name: 'B' }] }

      const loaded = load()
      const page = loaded.byId.get('under-test')

      expect(validatePage(page, {}, undefined, undefined, answers)).toEqual({
        ok: true
      })
      expect(
        renderContent(page, contextFor(loaded, page, { data: answers }))
          .addAnother.asksQuestion
      ).toBe(false)
    })

    it('lists each item with its summary and a change link that opens it', () => {
      const loaded = load()
      const page = loaded.byId.get('under-test')
      const data = { things: [{ name: 'A' }, { name: 'B' }] }

      const { rows } = renderContent(
        page,
        contextFor(loaded, page, { data })
      ).addAnother

      expect(rows).toEqual([
        {
          position: 0,
          summary: 'A',
          changeHref: `${loaded.byId.get('item').path}?_item=0`
        },
        {
          position: 1,
          summary: 'B',
          changeHref: `${loaded.byId.get('item').path}?_item=1`
        }
      ])
    })

    it.each(['maybe', ''])(
      'refuses the answer %j with the required message',
      (answer) => {
        expect(
          validatePage(list(), { more: answer }, undefined, undefined, {})
        ).toEqual({ ok: false, error: 'Say yes or no' })
      }
    )

    it('refuses an unanswered question with the required message', () => {
      expect(
        validatePage(list(), {}, undefined, undefined, {
          things: [{ name: 'A' }]
        }).error
      ).toBe('Say yes or no')
    })
  })
})
