import { afterEach, describe, expect, it } from 'vitest'

const fs = require('fs')
const path = require('path')
const {
  startKitLikeApp,
  browserAt
} = require('../../../test-support/kit-session-app')
const {
  trackTempDirs,
  writeContentFolder,
  writeSnapshotRecord
} = require('../../../test-support/content-folder')
const { viewEngine } = require('../../../test-support/view-engine')
const { createContextHook } = require('../snapshot-journeys/snapshot-view-hook')
const { loadJourney } = require('./loader')
const { dispatch } = require('./router')

const JOURNEY_ID = 'snapshot-contract'
const pagePath = (pageId) => `/${JOURNEY_ID}/${pageId}`
const FORM = 'application/x-www-form-urlencoded'
const PARTICIPANT_IMPORTER = "O'Brien & Sons"
const { tempDir, removeAll } = trackTempDirs()
const closers = []

const customPageFile = (title) => `---
type: custom
text:
  title: ${title}
  statusNotStarted: Not started
  statusInProgress: In progress
  statusComplete: Completed
button: Continue
---

# ${title}
`

const customEntry = (id) => `  - id: ${id}
    type: custom
    template: ${JOURNEY_ID}/${id}
    links: []
    preview:
      data:
        sampleView: {}`

const journeyYaml = `id: ${JOURNEY_ID}
name: ${JOURNEY_ID}
start: hub
preview:
  data:
    importer: Sample importer
pages:
${customEntry('hub')}
    next: importer
  - id: importer
    field: importer
    sessionKey: importer
    next: detail
  - id: detail
    field: detail
    sessionKey: detail
    set:
      snapshotDone_detail: true
    next: check
${customEntry('check')}
    next: dashboard
${customEntry('dashboard')}
`

const inputPageFile = (title) =>
  `---\ntype: input\nerrors:\n  required: Enter an answer\n---\n\n# ${title}\n`

const takenJourney = {
  yaml: journeyYaml,
  pages: {
    hub: customPageFile('Hub'),
    importer: inputPageFile('Importer'),
    detail: inputPageFile('Detail'),
    check: customPageFile('Check your answers'),
    dashboard: customPageFile('Dashboard')
  }
}

const statusWords = {
  notStarted: { textName: 'statusNotStarted', classes: 'tag-not-started' },
  inProgress: { textName: 'statusInProgress', classes: 'tag-in-progress' },
  complete: { textName: 'statusComplete', classes: 'tag-complete' }
}

const statusCellOf = (keys) => ({
  name: 'status1',
  kind: 'hubRow',
  keys,
  sampleState: 'complete',
  states: statusWords
})

const statusView =
  '<strong class="{{ data.snapshotView.statuses.status1.classes }}">{{ data.snapshotView.statuses.status1.text }}</strong>'

const writeTakenViews = () => {
  const viewsDir = path.join(tempDir('app'), 'views')
  fs.mkdirSync(path.join(viewsDir, JOURNEY_ID), { recursive: true })
  const views = {
    hub: statusView,
    dashboard: statusView,
    check: '<p>{{ data.snapshotView.answers.importer }}</p>'
  }
  Object.entries(views).forEach(([id, html]) =>
    fs.writeFileSync(path.join(viewsDir, JOURNEY_ID, `${id}.html`), html)
  )
  return viewsDir
}

const startTakenJourney = async () => {
  const contentDir = writeContentFolder({ [JOURNEY_ID]: takenJourney })
  const snapshotsDir = tempDir('snapshots')
  writeSnapshotRecord(snapshotsDir, JOURNEY_ID, {
    pages: {
      hub: { statusCells: [statusCellOf(['importer', 'snapshotDone_detail'])] },
      dashboard: {
        statusCells: [
          {
            ...statusCellOf(['importer', 'snapshotDone_detail', 'other']),
            kind: 'dashboard'
          }
        ]
      }
    }
  })
  const hooks = { context: createContextHook(snapshotsDir) }
  const environment = viewEngine({ layoutDir: writeTakenViews() })
  const journey = loadJourney(JOURNEY_ID, { contentDir })
  const app = await startKitLikeApp({
    mount(kit) {
      kit.use((req, res, next) => {
        res.render = (view, model) =>
          res.type('html').send(environment.render(`${view}.html`, model))
        next()
      })
      kit.use(journey.basePath, (req, res, next) =>
        dispatch(journey, journey.basePath, hooks, req, res, next)
      )
    }
  })
  closers.push(app.close)
  return browserAt(app.origin)
}

const bodyOf = async (browser, address) => (await browser.get(address)).text()

const statusTexts = {
  notStarted: 'Not started',
  inProgress: 'In progress',
  complete: 'Completed'
}

const statusHtml = ({ state }) =>
  `<strong class="${statusWords[state].classes}">${statusTexts[state]}</strong>`

afterEach(async () => {
  await Promise.all(closers.splice(0).map((close) => close()))
  removeAll()
})

describe('a journey written as the take writes it', () => {
  it('shows the sample statuses and the sample answer before any answer is given', async () => {
    const browser = await startTakenJourney()

    expect({
      hub: await bodyOf(browser, pagePath('hub')),
      dashboard: await bodyOf(browser, pagePath('dashboard')),
      check: await bodyOf(browser, pagePath('check'))
    }).toEqual({
      hub: statusHtml({ state: 'complete' }),
      dashboard: statusHtml({ state: 'complete' }),
      check: '<p>Sample importer</p>'
    })
  })

  it('shows the hub row in progress after the first question is answered', async () => {
    const browser = await startTakenJourney()

    await browser.post(
      pagePath('importer'),
      `importer=${encodeURIComponent(PARTICIPANT_IMPORTER)}`,
      FORM
    )

    expect(await bodyOf(browser, pagePath('hub'))).toBe(
      statusHtml({ state: 'inProgress' })
    )
  })

  it('shows the participant answer escaped once on the check answers page', async () => {
    const browser = await startTakenJourney()

    await browser.post(
      pagePath('importer'),
      `importer=${encodeURIComponent(PARTICIPANT_IMPORTER)}`,
      FORM
    )

    expect(await bodyOf(browser, pagePath('check'))).toBe(
      '<p>O&#39;Brien &amp; Sons</p>'
    )
  })

  it('shows the hub row complete and the dashboard in progress once a part that stores nothing is submitted', async () => {
    const browser = await startTakenJourney()
    await browser.post(
      pagePath('importer'),
      `importer=${encodeURIComponent(PARTICIPANT_IMPORTER)}`,
      FORM
    )

    await browser.post(pagePath('detail'), 'detail=done', FORM)

    expect({
      hub: await bodyOf(browser, pagePath('hub')),
      dashboard: await bodyOf(browser, pagePath('dashboard'))
    }).toEqual({
      hub: statusHtml({ state: 'complete' }),
      dashboard: statusHtml({ state: 'inProgress' })
    })
  })

  it('shows the sample on a preview visit after the participant has answered', async () => {
    const browser = await startTakenJourney()
    await browser.post(
      pagePath('importer'),
      `importer=${encodeURIComponent(PARTICIPANT_IMPORTER)}`,
      FORM
    )

    expect({
      hub: await bodyOf(browser, `${pagePath('hub')}?preview=1`),
      check: await bodyOf(browser, `${pagePath('check')}?preview=1`)
    }).toEqual({
      hub: statusHtml({ state: 'complete' }),
      check: '<p>Sample importer</p>'
    })
  })
})
