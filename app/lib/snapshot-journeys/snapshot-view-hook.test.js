import fs from 'fs'
import os from 'os'
import path from 'path'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

const { createContextHook } = require('./snapshot-view-hook')
const { buildContext } = require('../journey-engine/router')
const { loadJourney } = require('../journey-engine/loader')
const {
  trackTempDirs,
  writeContentFolder,
  writeSnapshotDataFile,
  writeSnapshotRecord
} = require('../../../test-support/content-folder')

const folders = trackTempDirs()

const JOURNEY_ID = 'taken'
const SAMPLE_NAME = 'Sample & Co'
const PARTICIPANT_NAME = "O'Brien & Sons"

const journeyYaml = `id: ${JOURNEY_ID}
name: ${JOURNEY_ID}
start: hub
summaryPage: summary
preview:
  data:
    name: ${JSON.stringify(SAMPLE_NAME)}
    arrivalDate: '2027-01-20'
pages:
  - id: hub
    preview:
      data:
        sampleView:
          value1: A sample text
    next: name
  - id: name
    field: name
    sessionKey: name
    next: arrival
  - id: arrival
    field: arrival
    sessionKey: arrivalDate
    next: summary
  - id: summary
    preview:
      data:
        sampleView:
          value1: A sample summary text
`

const pageFiles = ({ completeWord }) => ({
  hub: `---
type: content
text:
  statusNotStarted: Not started
  statusInProgress: In progress
  statusComplete: ${completeWord}
---

# Hub
`,
  name: '---\ntype: input\nerrors:\n  required: Enter a name\n---\n\n# Name\n',
  arrival: `---
type: date
errors:
  required: Enter the date
  invalid: Enter a real date
  before: Too early
  after: Too late
---

# Arrival
`,
  summary: '---\ntype: check-answers\n---\n\n# Check your answers\n'
})

const wordsOf = (...states) =>
  Object.fromEntries(
    states.map((state) => [
      state,
      {
        textName: `status${state[0].toUpperCase()}${state.slice(1)}`,
        classes: `tag-${state}`
      }
    ])
  )

const cells = [
  {
    name: 'status1',
    kind: 'hubRow',
    keys: ['name'],
    sampleState: 'notStarted',
    states: wordsOf('notStarted', 'inProgress', 'complete')
  },
  {
    name: 'status2',
    kind: 'hubRow',
    keys: ['arrivalDate', 'otherKey'],
    sampleState: 'complete',
    states: wordsOf('notStarted', 'inProgress', 'complete')
  },
  {
    name: 'status3',
    kind: 'hubRow',
    keys: ['otherKey'],
    sampleState: 'complete',
    states: wordsOf('complete')
  },
  {
    name: 'status4',
    kind: 'dashboard',
    keys: ['snapshotDone_part'],
    sampleState: 'notStarted',
    states: wordsOf('notStarted', 'complete')
  }
]

let snapshotsDir

beforeEach(() => {
  snapshotsDir = fs.mkdtempSync(path.join(os.tmpdir(), 'snapshots-'))
  folders.track(snapshotsDir)
  writeSnapshotRecord(snapshotsDir, JOURNEY_ID, {
    pages: { hub: { statusCells: cells } }
  })
})
afterEach(() => folders.removeAll())

const hubContextOf = ({
  method = 'GET',
  session = {},
  query = {},
  page = 'hub',
  completeWord = 'Completed'
} = {}) => {
  const contentDir = writeContentFolder({
    [JOURNEY_ID]: { yaml: journeyYaml, pages: pageFiles({ completeWord }) }
  })
  folders.track(contentDir)
  const journey = loadJourney(JOURNEY_ID, { contentDir })
  const req = { method, session: { data: session }, query, body: {} }
  return buildContext(req, {}, journey, journey.byId.get(page), {
    isPost: method === 'POST'
  })
}

const run = (ctx) => {
  createContextHook(snapshotsDir)(ctx)
  return ctx
}

const wordOf = (state) => ({
  text: { notStarted: 'Not started', inProgress: 'In progress' }[state],
  classes: `tag-${state}`
})

const completeWordOf = (text) => ({ text, classes: 'tag-complete' })

describe('the snapshot view hook', () => {
  it('shows the sample answers and the sample statuses on a live GET before any answer', () => {
    const { data } = run(hubContextOf())

    expect(data.snapshotView).toEqual({
      value1: 'A sample text',
      answers: { name: SAMPLE_NAME, arrivalDate: '20 January 2027' },
      statuses: {
        status1: wordOf('notStarted'),
        status2: completeWordOf('Completed'),
        status3: completeWordOf('Completed'),
        status4: wordOf('notStarted')
      }
    })
  })

  it('shows the participant answers, unescaped, and the statuses their answers give once an answer is given', () => {
    const { data } = run(hubContextOf({ session: { name: PARTICIPANT_NAME } }))

    expect(data.snapshotView.answers).toEqual({
      name: PARTICIPANT_NAME,
      arrivalDate: ''
    })
    expect(data.snapshotView.statuses).toEqual({
      status1: completeWordOf('Completed'),
      status2: wordOf('notStarted'),
      status3: completeWordOf('Completed'),
      status4: wordOf('notStarted')
    })
  })

  it('shows the status of a state in progress as the engine counts it', () => {
    const { data } = run(
      hubContextOf({ session: { arrivalDate: '2027-02-03' } })
    )

    expect(data.snapshotView.statuses.status2).toEqual(wordOf('inProgress'))
    expect(data.snapshotView.answers.arrivalDate).toBe('3 February 2027')
  })

  it('shows the participant statuses when only a done key is set', () => {
    const { data } = run(hubContextOf({ session: { snapshotDone_part: true } }))

    expect(data.snapshotView.statuses.status4).toEqual(
      completeWordOf('Completed')
    )
    expect(data.snapshotView.answers).toEqual({ name: '', arrivalDate: '' })
  })

  it('shows the word of the sample state for a state the record has no word for', () => {
    const { data } = run(hubContextOf({ session: { name: PARTICIPANT_NAME } }))

    expect(data.snapshotView.statuses.status3).toEqual(
      completeWordOf('Completed')
    )
  })

  it('shows the word the page file now holds', () => {
    const { data } = run(hubContextOf({ completeWord: 'Done' }))

    expect(data.snapshotView.statuses.status2).toEqual(completeWordOf('Done'))
  })

  it('shows the sample statuses and the preview answers on a preview GET', () => {
    const { data } = run(
      hubContextOf({
        session: { name: PARTICIPANT_NAME },
        query: { preview: '1' }
      })
    )

    expect(data.snapshotView.answers.name).toBe(SAMPLE_NAME)
    expect(data.snapshotView.statuses.status1).toEqual(wordOf('notStarted'))
  })

  it('never changes the session of a GET', () => {
    const session = { name: PARTICIPANT_NAME }
    const ctx = hubContextOf({ session })

    run(ctx)

    expect(session).toEqual({ name: PARTICIPANT_NAME })
    expect(ctx.data.snapshotView).toBeDefined()
  })

  it('shows the participant answers on a page with no status cells once a done key of another page is set', () => {
    const { data } = run(
      hubContextOf({ page: 'summary', session: { snapshotDone_part: true } })
    )

    expect(data.snapshotView.answers).toEqual({ name: '', arrivalDate: '' })
  })

  describe('a status word the record or the page file cannot give', () => {
    const warnings = []
    beforeEach(() => {
      vi.spyOn(console, 'warn').mockImplementation((message) =>
        warnings.push(message)
      )
    })
    afterEach(() => {
      warnings.length = 0
      vi.restoreAllMocks()
    })

    it('warns naming the journey, page, cell and state when the record has no word for the state', () => {
      run(hubContextOf({ session: { name: PARTICIPANT_NAME } }))

      expect(warnings).toEqual([
        'Snapshot status cell has no word for state: journey taken page hub cell status3 state notStarted'
      ])
    })

    it('warns naming the text entry when the page file lacks the one the record names', () => {
      writeSnapshotRecord(snapshotsDir, JOURNEY_ID, {
        pages: {
          hub: {
            statusCells: [
              {
                name: 'status1',
                kind: 'hubRow',
                keys: ['name'],
                sampleState: 'notStarted',
                states: {
                  notStarted: { textName: 'statusGone', classes: 'tag' }
                }
              }
            ]
          }
        }
      })

      run(hubContextOf())

      expect(warnings).toEqual([
        'Snapshot status cell names a text entry the page file lacks: journey taken page hub cell status1 text statusGone'
      ])
    })
  })

  it('leaves the data of a POST as the session', () => {
    const session = { name: PARTICIPANT_NAME }
    const ctx = hubContextOf({ method: 'POST', session })

    run(ctx)

    expect(ctx.data).toBe(session)
  })

  it('leaves the data of a page with no sample view as the session', () => {
    const session = { name: PARTICIPANT_NAME }
    const ctx = hubContextOf({ page: 'name', session })

    run(ctx)

    expect(ctx.data).toBe(session)
  })
})

describe('the snapshot view hook for a laid-out picker', () => {
  const PICKER_YAML = `id: ${JOURNEY_ID}
name: ${JOURNEY_ID}
start: pick
summaryPage: summary
preview:
  data:
    country: ES
pages:
  - id: pick
    template: pick
    next: summary
  - id: summary
    preview:
      data:
        sampleView:
          value1: A sample summary text
`
  const PICKER_FILES = {
    pick: '---\ntype: content\n---\n\n# Pick\n',
    summary: '---\ntype: check-answers\n---\n\n# Check your answers\n'
  }
  const COUNTRIES = [
    { code: 'FR', name: 'France' },
    { code: 'ES', name: 'Spain' }
  ]
  const pickerField = {
    field: 'country',
    answerKey: 'country',
    list: 'countries',
    valueProperty: 'code',
    labelProperty: 'name'
  }

  let pickerRoot
  let pickerSnapshotsDir

  const writePicker = ({ field, list }) => {
    writeSnapshotRecord(pickerSnapshotsDir, JOURNEY_ID, {
      referenceLists: {
        countries: `app/data/${JOURNEY_ID}/countries.json`
      },
      pages: { pick: { listBackedFields: [field] } }
    })
    writeSnapshotDataFile(
      pickerRoot,
      `app/data/${JOURNEY_ID}/countries.json`,
      list
    )
  }

  beforeEach(() => {
    pickerRoot = folders.tempDir('prototype')
    pickerSnapshotsDir = path.join(pickerRoot, 'snapshots')
    writePicker({ field: pickerField, list: COUNTRIES })
  })

  const summaryContextOf = (session) => {
    const contentDir = writeContentFolder({
      [JOURNEY_ID]: { yaml: PICKER_YAML, pages: PICKER_FILES }
    })
    folders.track(contentDir)
    const journey = loadJourney(JOURNEY_ID, { contentDir })
    const req = {
      method: 'GET',
      session: { data: session },
      query: {},
      body: {}
    }
    const ctx = buildContext(req, {}, journey, journey.byId.get('summary'), {
      isPost: false
    })
    createContextHook(pickerSnapshotsDir)(ctx)
    return ctx
  }

  it('shows the list label of the value the participant picked', () => {
    const { data } = summaryContextOf({ country: 'FR' })

    expect(data.snapshotView.answers).toEqual({ country: 'France' })
  })

  it('shows the list label of the sample value before any answer is given', () => {
    const { data } = summaryContextOf({})

    expect(data.snapshotView.answers).toEqual({ country: 'Spain' })
  })

  it('shows the nested label property of the entry holding the value', () => {
    writePicker({
      field: { ...pickerField, labelProperty: 'address.name' },
      list: [
        { code: 'FR', address: { name: 'Paris office' } },
        { code: 'ES', address: { name: 'Madrid office' } }
      ]
    })

    const { data } = summaryContextOf({ country: 'FR' })

    expect(data.snapshotView.answers).toEqual({ country: 'Paris office' })
  })

  it('shows the label of an entry whose value is a number, for the stored text of it', () => {
    writePicker({
      field: { ...pickerField, valueProperty: 'id' },
      list: [
        { id: 1, name: 'France' },
        { id: 2, name: 'Spain' }
      ]
    })

    const { data } = summaryContextOf({ country: '1' })

    expect(data.snapshotView.answers).toEqual({ country: 'France' })
  })

  it('shows the stored value, with one warning, when the list does not hold it', () => {
    const warnings = []
    vi.spyOn(console, 'warn').mockImplementation((message) =>
      warnings.push(message)
    )

    const { data } = summaryContextOf({ country: 'XX' })

    expect(data.snapshotView.answers).toEqual({ country: 'XX' })
    expect(warnings).toEqual([
      'Snapshot list-backed answer is not in its list: journey taken page summary field country value XX'
    ])
  })
})
