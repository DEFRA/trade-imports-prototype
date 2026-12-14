import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest'

const fs = require('fs')
const path = require('path')
const {
  startStandInRealFrontend
} = require('../../../test-support/stand-in-real-frontend')
const {
  startKitLikeApp,
  browserAt
} = require('../../../test-support/kit-session-app')
const {
  writeOverlayFolder,
  radiosMarkdown,
  checkoutWithGovukFrontend,
  takenFormWithNote
} = require('../../../test-support/overlay-folder')
const { quietTestRun } = require('../../../test-support/quiet-test-run')

const BASE = '/high-risk-plants/notifications'
const FORM = 'application/x-www-form-urlencoded'
const PLACEHOLDER = 'placeholder-date'

const closers = []
const tempDirs = []

const { silenceConsole, closeAndRemove, restoreMocks } = quietTestRun({
  vi,
  closers,
  tempDirs
})
beforeEach(silenceConsole)
afterEach(closeAndRemove)
afterEach(restoreMocks)

const arrivalStatusField = {
  name: 'arrivalStatus',
  mandatory: true,
  gateRead: false,
  controls: ['arrivalStatus']
}

const takenArrivalStatusDroppingDate = () => ({
  id: 'arrival-status',
  yaml: `field: arrivalStatus\nplaceholders:\n  arrivalDate: ${PLACEHOLDER}`,
  markdown: radiosMarkdown('Taken heading', 'arrivalStatus', [
    'already-arrived',
    'not-yet-arrived'
  ]),
  record: {
    page: { id: 'arrival-status', slug: 'arrival-status' },
    fields: [
      arrivalStatusField,
      {
        name: 'arrivalDate',
        mandatory: true,
        gateRead: false,
        controls: ['arrivalDate']
      }
    ]
  }
})

const LIVE_DATA_TEMPLATE = `<p id="source">{{ liveData.source }}</p>
{% for list in liveData.summaryLists %}
<ul class="list">{% for row in list.rows %}<li>{{ row.key.text }}={{ row.value.text }}</li>{% endfor %}</ul>
{% endfor %}
<ul class="answers">{% for row in liveData.answerRows %}<li>{{ row.key.text }}={{ row.value.text }}</li>{% endfor %}</ul>
<p id="by-journey">{{ liveData.answersByJourney | dump }}</p>`

const takenLivePage = ({ id, slug, location }) => ({
  id,
  yaml: `template: high-risk-plants/views/${id}\nlinks: []`,
  markdown: '---\ntype: custom\ntext: {}\n---\n\n# Live data heading\n',
  record: { page: { id, slug, ...(location && { location }) }, fields: [] },
  view: LIVE_DATA_TEMPLATE
})

const takenCheckAnswers = () =>
  takenLivePage({ id: 'notification-view', slug: 'notification-view' })

const researchManifest = () =>
  JSON.stringify({
    frontend: 'plants',
    set: 'high-risk-plants',
    pin: 'a'.repeat(40),
    researchMode: true
  })

const setUp = async ({ entries, researchMode = false }) => {
  const frontend = await startStandInRealFrontend()
  closers.push(() => frontend.close())
  const overlaysDir = writeOverlayFolder({ set: 'high-risk-plants', entries })
  tempDirs.push(overlaysDir)
  if (researchMode) {
    fs.writeFileSync(
      path.join(overlaysDir, 'high-risk-plants', 'overlay.json'),
      researchManifest()
    )
  }
  const overlay = {
    id: 'high-risk-plants',
    frontend: 'plants',
    set: 'high-risk-plants',
    setBase: '/high-risk-plants',
    pin: 'a'.repeat(40),
    port: frontend.port,
    overlaysDir,
    ...checkoutWithGovukFrontend({
      tempDirs,
      inventoryRows: [
        { id: 'dashboard', slug: '' },
        { id: 'arrival-status', slug: 'arrival-status' },
        { id: 'notification-view', slug: 'notification-view' }
      ]
    })
  }
  const app = await startKitLikeApp([overlay])
  closers.push(app.close)
  return { frontend, browser: browserAt(app.origin) }
}

const row = (key, value, changePage) => ({
  key: { text: key },
  value: { text: value },
  actions: {
    items: [{ href: `${BASE}/n1/${changePage}?return=notification-view` }]
  }
})

const viewModelOf = (rows) => ({
  sections: [{ heading: 'Section', cards: [{ title: 'Card', rows }] }]
})

const listItemsOf = (html, className) =>
  [...html.matchAll(new RegExp(`<ul class="${className}">(.*?)</ul>`, 'gs'))]
    .flatMap(([, list]) => [...list.matchAll(/<li>(.*?)<\/li>/g)])
    .map(([, item]) => item)

const answerArrivalStatus = (browser) =>
  browser.post(
    `${BASE}/n1/arrival-status`,
    'arrivalStatus=already-arrived&action=continue',
    FORM
  )

describe('a taken live-data page', () => {
  it('gives its template the real rows of the view model the pinned frontend answers', async () => {
    const { browser, frontend } = await setUp({
      entries: [takenCheckAnswers()]
    })
    frontend.journeyPage.viewModel = viewModelOf([
      row('Has it arrived?', 'Yes', 'arrival-status')
    ])

    const html = await (
      await browser.get(`${BASE}/n1/notification-view`)
    ).text()

    expect(html).toContain('<p id="source">view-model</p>')
    expect(listItemsOf(html, 'list')).toEqual(['Has it arrived?=Yes'])
  })

  it('gives its template the import references, the species blocks and the groups of a card, as the real page lists them', async () => {
    const { browser, frontend } = await setUp({
      entries: [takenCheckAnswers()]
    })
    frontend.journeyPage.viewModel = {
      viewHeader: {
        importReferences: {
          heading: 'Import references',
          rows: [row('Notification reference', 'N1', 'arrival-status')]
        }
      },
      sections: [
        {
          cards: [
            {
              title: 'Card',
              rows: [row('Has it arrived?', 'Yes', 'arrival-status')],
              speciesBlocks: [
                { heading: 'Species', rows: [row('Animals', '2', 'x')] }
              ],
              groups: [{ heading: 'Group', rows: [row('Name', 'Jo', 'x')] }]
            }
          ]
        }
      ]
    }

    const html = await (
      await browser.get(`${BASE}/n1/notification-view`)
    ).text()

    expect(listItemsOf(html, 'list')).toEqual([
      'Notification reference=N1',
      'Has it arrived?=Yes',
      'Animals=2',
      'Name=Jo'
    ])
  })

  it('serves the answers mirror, labelled by the page files, when the pinned frontend answers no view model', async () => {
    const { browser } = await setUp({
      entries: [takenArrivalStatusDroppingDate(), takenCheckAnswers()]
    })
    await answerArrivalStatus(browser)

    const html = await (
      await browser.get(`${BASE}/n1/notification-view`)
    ).text()

    expect(html).toContain('<p id="source">answers-mirror</p>')
    expect(listItemsOf(html, 'list')).toEqual([])
    expect(listItemsOf(html, 'answers')).toEqual([
      'Taken heading=already-arrived'
    ])
  })

  it('serves the answers mirror when the pinned frontend answers a view model that cannot be parsed', async () => {
    const { browser, frontend } = await setUp({
      entries: [takenArrivalStatusDroppingDate(), takenCheckAnswers()]
    })
    await answerArrivalStatus(browser)
    frontend.journeyPage.viewModelBody = '{"sections":'

    const html = await (
      await browser.get(`${BASE}/n1/notification-view`)
    ).text()

    expect(html).toContain('<p id="source">answers-mirror</p>')
    expect(listItemsOf(html, 'answers')).toEqual([
      'Taken heading=already-arrived'
    ])
  })

  it('shows the answer of a question only the prototype asks as a row beside the real rows', async () => {
    const { browser, frontend } = await setUp({
      entries: [takenFormWithNote(), takenCheckAnswers()]
    })
    await browser.post(
      `${BASE}/n1/arrival-status`,
      'arrivalStatus=already-arrived&note=Left+at+the+gate&action=continue',
      FORM
    )
    frontend.journeyPage.viewModel = viewModelOf([
      row('Has it arrived?', 'Yes', 'arrival-status')
    ])

    const html = await (
      await browser.get(`${BASE}/n1/notification-view`)
    ).text()

    expect(listItemsOf(html, 'list')).toEqual(['Has it arrived?=Yes'])
    expect(listItemsOf(html, 'answers')).toEqual(['Note=Left at the gate'])
  })

  describe('with the ledger listing a placeholder the prototype answered', () => {
    const rowsAfterPlaceholderAnswer = async ({ researchMode }) => {
      const { browser, frontend } = await setUp({
        entries: [takenArrivalStatusDroppingDate(), takenCheckAnswers()],
        researchMode
      })
      await answerArrivalStatus(browser)
      frontend.journeyPage.viewModel = viewModelOf([
        row('Has it arrived?', 'Yes', 'arrival-status'),
        row('Arrival date', PLACEHOLDER, 'arrival-status')
      ])
      const html = await (
        await browser.get(`${BASE}/n1/notification-view`)
      ).text()
      return listItemsOf(html, 'list')
    }

    it('hides the placeholder row in research mode and keeps the real row of the same page', async () => {
      expect(await rowsAfterPlaceholderAnswer({ researchMode: true })).toEqual([
        'Has it arrived?=Yes'
      ])
    })

    it('shows every row, the placeholder row included, when research mode is off', async () => {
      expect(await rowsAfterPlaceholderAnswer({ researchMode: false })).toEqual(
        ['Has it arrived?=Yes', `Arrival date=${PLACEHOLDER}`]
      )
    })
  })

  it('serves a taken dashboard at the set base with the answers of every notification grouped by journey id', async () => {
    const { browser, frontend } = await setUp({
      entries: [
        takenArrivalStatusDroppingDate(),
        takenLivePage({ id: 'dashboard', slug: '' })
      ]
    })
    await answerArrivalStatus(browser)
    frontend.journeyPage.viewModel = { notifications: [] }

    const html = await (await browser.get('/high-risk-plants')).text()

    expect(html).toContain('<p id="source">view-model</p>')
    expect(html).toContain(
      '{&quot;n1&quot;:{&quot;arrivalStatus&quot;:&quot;already-arrived&quot;}}'
    )
  })

  it('serves a taken dashboard with no answers of its own before any notification is answered', async () => {
    const { browser, frontend } = await setUp({
      entries: [takenLivePage({ id: 'dashboard', slug: '' })]
    })
    frontend.journeyPage.viewModel = { notifications: [] }

    const html = await (await browser.get('/high-risk-plants')).text()

    expect(html).toContain('<p id="source">view-model</p>')
    expect(html).toContain('<p id="by-journey">{}</p>')
    expect(listItemsOf(html, 'answers')).toEqual([])
  })

  it('serves a taken hub at the notification path', async () => {
    const { browser, frontend } = await setUp({
      entries: [
        takenLivePage({ id: 'hub', slug: '', location: 'notification' })
      ]
    })
    frontend.journeyPage.viewModel = { notifications: [] }

    const html = await (await browser.get(BASE + '/n1')).text()

    expect(html).toContain('<p id="source">view-model</p>')
  })
})
