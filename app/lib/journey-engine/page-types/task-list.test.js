import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import {
  loadJourneyAroundPage,
  removeLoadedJourneys
} from '../../../../test-support/content-folder'
import { getEdges } from '../flow'
import { renderContent } from '../router'
import { statusOf } from './task-list'

const STATUSES = `statuses:
  notStarted: Not yet started
  inProgress: In progress
  complete: Completed`

describe('task list page type', () => {
  const load = ({
    tasks,
    copy = 'a: { title: Task A }',
    statuses = STATUSES
  }) =>
    loadJourneyAroundPage('hub', {
      entry: ['tasks:', ...tasks.map((task) => `  - ${task}`)],
      session: ['answerA', 'answerB'],
      extraEntries: [
        '  - id: question-a',
        '    field: answer-a',
        '    next: under-test'
      ],
      extraPages: {
        'question-a':
          '---\ntype: input\nerrors:\n  required: Enter A\n---\n\n# A\n'
      },
      markdown: `---
type: task-list
tasks:
  ${copy}
${statuses}
---

# Hub
`
    })

  const ROW = '{ id: a, page: question-a, keys: [answerA, answerB] }'

  beforeEach(() => {
    vi.spyOn(console, 'warn').mockImplementation(() => {})
  })

  afterEach(() => {
    vi.restoreAllMocks()
    removeLoadedJourneys()
  })

  describe('the status of a row', () => {
    const task = { keys: ['answerA', 'answerB'] }

    it.each([
      ['none', {}, 'notStarted'],
      ['some', { answerA: 'x' }, 'inProgress'],
      ['all', { answerA: 'x', answerB: 'y' }, 'complete']
    ])(
      'is worked out from the answers stored when %s are answered',
      (_n, data, status) => {
        expect(statusOf(task, data)).toBe(status)
      }
    )
  })

  describe('the rows shown', () => {
    it('shows a row only while its condition holds', () => {
      const journey = load({
        tasks: [
          ROW,
          '{ id: b, page: question-a, keys: [answerA], when: { key: answerB, isSet: true } }'
        ],
        copy: 'a: { title: Task A }\n  b: { title: Task B }'
      })
      const hub = journey.byId.get('under-test')
      const titles = (data) =>
        renderContent(hub, { journey, data, body: {}, query: {} }).taskRows.map(
          (row) => row.title
        )

      expect(titles({})).toEqual(['Task A'])
      expect(titles({ answerB: 'y' })).toEqual(['Task A', 'Task B'])
    })

    it('gives each row its title, status word and link to the page', () => {
      const journey = load({ tasks: [ROW] })
      const hub = journey.byId.get('under-test')

      const [row] = renderContent(hub, {
        journey,
        data: { answerA: 'x' },
        body: {},
        query: {}
      }).taskRows

      expect(row).toMatchObject({
        title: 'Task A',
        statusText: 'In progress',
        href: journey.byId.get('question-a').path
      })
    })
  })

  describe('what the loader refuses', () => {
    it('refuses a row that names an unknown page, naming the row', () => {
      expect(() =>
        load({ tasks: ['{ id: a, page: nowhere, keys: [answerA] }'] })
      ).toThrow(/pages\.under-test\.tasks\[0\] \('a'\): unknown page 'nowhere'/)
    })

    it('refuses a row with no title in the page file', () => {
      expect(() =>
        load({ tasks: [ROW], copy: 'b: { title: Task B }' })
      ).toThrow(/row 'a' needs a title under 'tasks' in the page file/)
    })

    it('refuses a missing status word', () => {
      expect(() =>
        load({ tasks: [ROW], statuses: 'statuses:\n  notStarted: Not yet' })
      ).toThrow(/needs a status word 'inProgress'/)
    })

    it('refuses a status key that no page stores', () => {
      expect(() =>
        load({
          tasks: ['{ id: a, page: question-a, keys: [nobodyStoresThis] }']
        })
      ).toThrow(/no page of the journey stores 'nobodyStoresThis'/)
    })
  })

  it('links each row whose page is known once the journey is loaded', () => {
    const hub = load({ tasks: [ROW] }).byId.get('under-test')

    expect(hub.links).toEqual([{ goto: 'question-a', text: 'Task A' }])
  })

  it('draws a link edge from the hub to each row whose page is known', () => {
    const journey = load({ tasks: [ROW] })

    const edges = getEdges(journey)

    expect(edges).toContainEqual({
      fromId: 'under-test',
      toId: 'question-a',
      label: 'Task A',
      kind: 'link'
    })
  })
})
