import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest'

const fs = require('fs')
const path = require('path')
const {
  startStandInRealFrontend,
  NEXT_PAGE_PATH,
  EMPTY_ANSWER_MESSAGE
} = require('../../../test-support/stand-in-real-frontend')
const {
  startKitLikeApp,
  browserAt
} = require('../../../test-support/kit-session-app')
const {
  writeOverlayFolder,
  radiosMarkdown,
  newPageEntry,
  checkoutWithGovukFrontend
} = require('../../../test-support/overlay-folder')
const { quietTestRun } = require('../../../test-support/quiet-test-run')

const { readLedger } = require('./ledger')

const BASE = '/high-risk-plants/notifications'
const FORM = 'application/x-www-form-urlencoded'

const closers = []
const tempDirs = []

const arrivalStatusField = {
  name: 'arrivalStatus',
  mandatory: true,
  gateRead: false,
  controls: ['arrivalStatus']
}

const takenRadios = ({ fields = [arrivalStatusField], yaml = '' } = {}) => ({
  id: 'arrival-status',
  yaml: `field: arrivalStatus\n${yaml}`,
  markdown: radiosMarkdown('Taken heading', 'arrivalStatus', [
    'already-arrived',
    'not-yet-arrived'
  ]),
  record: { page: { id: 'arrival-status', slug: 'arrival-status' }, fields }
})

const takenRadiosDroppingDateField = () =>
  takenRadios({
    fields: [
      arrivalStatusField,
      {
        name: 'arrivalDate',
        mandatory: true,
        gateRead: false,
        controls: ['arrivalDate']
      }
    ],
    yaml: 'placeholders:\n  arrivalDate: placeholder-date'
  })

const postArrivalStatus = (browser) =>
  browser.post(
    `${BASE}/n1/arrival-status`,
    'arrivalStatus=already-arrived',
    FORM
  )

const takenForm = () => ({
  id: 'arrival-status',
  yaml: 'sessionKey: statusPage',
  markdown: `---
type: form
fields:
  - name: arrivalStatus
    label: Status
  - name: note
    label: Note
button: Continue
---

# Taken form heading
`,
  record: {
    page: { id: 'arrival-status', slug: 'arrival-status' },
    fields: [arrivalStatusField]
  }
})

const addedRadios = () =>
  newPageEntry({
    id: 'extra-question',
    field: 'extraQuestion',
    after: 'arrival-status',
    heading: 'Added heading'
  })

const chainedRadios = () =>
  newPageEntry({
    id: 'second-extra',
    field: 'secondExtra',
    after: 'extra-question',
    heading: 'Chained heading'
  })

const setUp = async (entries) => {
  const frontend = await startStandInRealFrontend()
  closers.push(() => frontend.close())
  const overlaysDir = writeOverlayFolder({ set: 'high-risk-plants', entries })
  tempDirs.push(overlaysDir)
  const overlay = {
    id: 'high-risk-plants',
    set: 'high-risk-plants',
    setBase: '/high-risk-plants',
    pin: 'a'.repeat(40),
    port: frontend.port,
    overlaysDir,
    ...checkoutWithGovukFrontend({
      tempDirs,
      inventoryRows: [
        { id: 'arrival-status', slug: 'arrival-status' },
        { id: 'arrival-details', slug: 'arrival-details' }
      ]
    })
  }
  const app = await startKitLikeApp([overlay])
  closers.push(app.close)
  return { frontend, overlay, overlaysDir, browser: browserAt(app.origin) }
}

const { silenceConsole, closeAndRemove, restoreMocks } = quietTestRun({
  vi,
  closers,
  tempDirs
})
beforeEach(silenceConsole)
afterEach(closeAndRemove)
afterEach(restoreMocks)

describe('a taken page on GET', () => {
  it('shows the designer heading inside the real header, banner, footer and Back link, with the real answer checked', async () => {
    const { browser } = await setUp([takenRadios()])
    await browser.post(
      `${BASE}/n1/arrival-status`,
      'arrivalStatus=already-arrived',
      FORM
    )

    const html = await (await browser.get(`${BASE}/n1/arrival-status`)).text()

    expect(html).toContain('Real header')
    expect(html).toContain('Real phase banner')
    expect(html).toContain('Real footer')
    expect(html).toContain(
      'href="/high-risk-plants/notifications/n1/commodity-type"'
    )
    expect(html).toContain('Taken heading')
    expect(html).not.toContain('Has it arrived?</legend>')
    expect(html).toMatch(/value="already-arrived"[^>]*checked/)
  })

  it('shows the real page again once the taken page is let go', async () => {
    const { browser, overlaysDir } = await setUp([takenRadios()])
    fs.rmSync(path.join(overlaysDir, 'high-risk-plants', 'journey.yaml'))

    const html = await (await browser.get(`${BASE}/n1/arrival-status`)).text()

    expect(html).toContain('Has it arrived?</legend>')
    expect(html).not.toContain('Taken heading')
  })
})

describe('a taken page on POST', () => {
  it('writes through the crumb from the cookie, the latest token, the real field and the pressed button, and relays the 302 and its cookie', async () => {
    const { browser, frontend } = await setUp([takenRadios()])
    await browser.get(`${BASE}/n1/arrival-status`)

    const response = await browser.post(
      `${BASE}/n1/arrival-status?from=trail`,
      'arrivalStatus=already-arrived&action=continue&crumb=forged',
      FORM
    )

    const [post] = frontend.journeyPage.posts
    expect(post.url).toBe(`${BASE}/n1/arrival-status?from=trail`)
    expect(post.fields).toEqual(
      expect.arrayContaining([
        ['crumb', 'abc'],
        ['concurrencyToken', String(frontend.journeyPage.token)],
        ['arrivalStatus', 'already-arrived'],
        ['action', 'continue']
      ])
    )
    expect(response.status).toBe(302)
    expect(response.headers.get('location')).toBe(NEXT_PAGE_PATH)
    expect(response.headers.getSetCookie()).toContain('seen=1; Path=/')
  })

  it('shows the real message in the taken page error summary and against its field', async () => {
    const { browser } = await setUp([takenRadios()])

    const response = await browser.post(
      `${BASE}/n1/arrival-status`,
      'action=continue',
      FORM
    )
    const html = await response.text()

    expect(response.status).toBe(400)
    expect(html).toContain('govuk-error-summary')
    expect(html).toContain(EMPTY_ANSWER_MESSAGE)
    expect(html).toContain('Taken heading')
    expect(html).toContain('Real footer')
  })

  it('posts the stated placeholder under its real field name for a required field the page dropped', async () => {
    const { browser, frontend } = await setUp([takenRadiosDroppingDateField()])

    await postArrivalStatus(browser)

    expect(frontend.journeyPage.posts[0].fields).toContainEqual([
      'arrivalDate',
      'placeholder-date'
    ])
  })

  it('passes a page with a refused placeholder through to the real page', async () => {
    const { browser } = await setUp([
      takenRadios({
        fields: [
          arrivalStatusField,
          {
            name: 'arrivalDate',
            mandatory: true,
            gateRead: false,
            controls: ['arrivalDate']
          }
        ]
      })
    ])

    const html = await (await browser.get(`${BASE}/n1/arrival-status`)).text()

    expect(html).toContain('Has it arrived?</legend>')
  })
})

describe('Kit-only answers', () => {
  it('keeps an answer with no real field in the session per notification, out of the real post and out of the flat data', async () => {
    const { browser, frontend } = await setUp([takenForm()])
    await browser.get('/kit/data?country=Spain')

    await browser.post(
      `${BASE}/n1/arrival-status`,
      'arrivalStatus=already-arrived&note=kept&action=continue',
      FORM
    )
    const session = await (await browser.get('/kit/data')).json()
    const again = await (await browser.get(`${BASE}/n1/arrival-status`)).text()
    const otherNotification = await (
      await browser.get(`${BASE}/n2/arrival-status`)
    ).text()

    expect(
      frontend.journeyPage.posts[0].fields.map(([name]) => name)
    ).not.toContain('note')
    expect(session.data).toEqual({ country: 'Spain' })
    expect(session.overlayAnswers['high-risk-plants'].n1.answers).toEqual({
      note: 'kept'
    })
    expect(again).toContain('value="kept"')
    expect(otherNotification).not.toContain('value="kept"')
    expect(again).toContain('value="already-arrived"')
  })
})

describe('a new page', () => {
  it('sends the participant to the new page first, then on to the real target, each time the after page is answered', async () => {
    const { browser } = await setUp([addedRadios()])

    const first = await browser.post(
      `${BASE}/n1/arrival-status`,
      'arrivalStatus=already-arrived',
      FORM
    )
    const page = await browser.get(`${BASE}/n1/extra-question`)
    const answered = await browser.post(
      `${BASE}/n1/extra-question`,
      'extraQuestion=a',
      FORM
    )
    const second = await browser.post(
      `${BASE}/n1/arrival-status`,
      'arrivalStatus=already-arrived',
      FORM
    )

    expect(first.headers.get('location')).toBe(`${BASE}/n1/extra-question`)
    const html = await page.text()
    expect(html).toContain('Added heading')
    expect(html).toContain('Real header')
    expect(answered.headers.get('location')).toBe(NEXT_PAGE_PATH)
    expect(second.headers.get('location')).toBe(`${BASE}/n1/extra-question`)
  })

  it('shows the new page error and stays when nothing is answered', async () => {
    const { browser } = await setUp([addedRadios()])

    const response = await browser.post(`${BASE}/n1/extra-question`, '', FORM)

    expect(response.status).toBe(400)
    expect(await response.text()).toContain('Your own message')
  })
})

describe('chained new pages', () => {
  it('sends the participant through each new page in turn, then on to the real target', async () => {
    const { browser } = await setUp([addedRadios(), chainedRadios()])

    const real = await postArrivalStatus(browser)
    const first = await browser.post(
      `${BASE}/n1/extra-question`,
      'extraQuestion=a',
      FORM
    )
    const second = await browser.post(
      `${BASE}/n1/second-extra`,
      'secondExtra=b',
      FORM
    )

    expect(real.headers.get('location')).toBe(`${BASE}/n1/extra-question`)
    expect(first.headers.get('location')).toBe(`${BASE}/n1/second-extra`)
    expect(second.headers.get('location')).toBe(NEXT_PAGE_PATH)
  })

  it('shows a chained page inside the chrome of the real page at the head of its chain when no target is held', async () => {
    const { browser, frontend } = await setUp([addedRadios(), chainedRadios()])

    const response = await browser.get(`${BASE}/n1/second-extra`)

    const html = await response.text()
    expect(html).toContain('Chained heading')
    expect(html).toContain('Real header')
    expect(frontend.journeyPage.gets).toEqual([`${BASE}/n1/arrival-status`])
  })
})

describe('a taken custom page', () => {
  const takenCustom = () => ({
    id: 'arrival-status',
    yaml: 'template: high-risk-plants/views/arrival-status\nlinks: []',
    markdown:
      '---\ntype: custom\ntext: {}\nbutton: Continue\n---\n\n# Custom heading\n',
    record: {
      page: { id: 'arrival-status', slug: 'arrival-status' },
      fields: [arrivalStatusField]
    },
    view: `<form method="post">
{{ govukRadios({ name: "arrivalStatus", idPrefix: "arrivalStatus", items: [{ value: "already-arrived", text: "Arrived" }] }) }}
{{ govukInput({ id: "note", name: "note", label: { text: "Note" }, value: data.note }) }}
{% if error %}<p id="own-error">{{ error }}</p>{% endif %}
</form>`
  })

  it('keeps an answer with no real field in the session under the overlay and notification, and shows it again', async () => {
    const { browser, frontend } = await setUp([takenCustom()])

    await browser.post(
      `${BASE}/n1/arrival-status`,
      'arrivalStatus=already-arrived&note=kept&action=continue',
      FORM
    )
    const session = await (await browser.get('/kit/data')).json()
    const again = await (await browser.get(`${BASE}/n1/arrival-status`)).text()

    expect(
      frontend.journeyPage.posts[0].fields.map(([name]) => name)
    ).not.toContain('note')
    expect(session.overlayAnswers['high-risk-plants'].n1.answers).toEqual({
      note: 'kept'
    })
    expect(again).toContain('value="kept"')
  })

  it('shows a refused message against the page own field', async () => {
    const { browser } = await setUp([takenCustom()])

    const response = await browser.post(
      `${BASE}/n1/arrival-status`,
      'action=continue',
      FORM
    )

    expect(await response.text()).toContain(
      `<p id="own-error">${EMPTY_ANSWER_MESSAGE}</p>`
    )
  })
})

describe('the ledger a taken page writes', () => {
  const ledgerOf = (overlay) =>
    readLedger(overlay).map(({ kind, page, detail, count }) => ({
      kind,
      page,
      detail,
      count
    }))

  const overlayWarnLines = () =>
    console.warn.mock.calls
      .map(([line]) => line)
      .filter((line) => line.startsWith('Overlay '))

  it('records the real refusal of a write-through with the field and its message', async () => {
    const { browser, overlay } = await setUp([takenRadios()])

    await browser.post(`${BASE}/n1/arrival-status`, 'action=continue', FORM)

    expect(ledgerOf(overlay)).toEqual([
      {
        kind: 'refused-answer',
        page: 'arrival-status',
        detail: `arrivalStatus: ${EMPTY_ANSWER_MESSAGE}`,
        count: 1
      }
    ])
  })

  it('records a refused answer with the real message when the real service answers 422 with an error summary', async () => {
    const { browser, overlay, frontend } = await setUp([takenRadios()])
    frontend.journeyPage.refusalStatus = 422

    const response = await browser.post(
      `${BASE}/n1/arrival-status`,
      'action=continue',
      FORM
    )

    expect(response.status).toBe(422)
    expect(ledgerOf(overlay)).toEqual([
      {
        kind: 'refused-answer',
        page: 'arrival-status',
        detail: `arrivalStatus: ${EMPTY_ANSWER_MESSAGE}`,
        count: 1
      }
    ])
  })

  it('relays a 500 to a write-through with its real status and records no refused answer', async () => {
    const { browser, overlay, frontend } = await setUp([takenRadios()])
    frontend.journeyPage.failPostsWith = 500

    const response = await browser.post(
      `${BASE}/n1/arrival-status`,
      'arrivalStatus=already-arrived&action=continue',
      FORM
    )

    expect(response.status).toBe(500)
    expect(await response.text()).toContain('The real service failed')
    expect(ledgerOf(overlay)).toEqual([])
    expect(overlayWarnLines()).toEqual([
      `Overlay high-risk-plants, page arrival-status, notification n1: real 500 relayed`
    ])
  })

  it('logs one warn line with the overlay, pin, page, notification, kind, real status and message for a refused answer', async () => {
    const { browser, overlay } = await setUp([takenRadios()])

    await browser.post(`${BASE}/n1/arrival-status`, 'action=continue', FORM)

    expect(overlayWarnLines()).toEqual([
      `Overlay high-risk-plants at pin ${overlay.pin}: ledger refused-answer on page arrival-status, notification n1, real status 400, messages arrivalStatus: ${EMPTY_ANSWER_MESSAGE}`
    ])
  })

  it('logs one warn line for a guard redirect', async () => {
    const { browser, overlay, frontend } = await setUp([takenRadios()])
    frontend.journeyPage.redirectGetsTo = `${BASE}/n1/commodity-type`

    await browser.get(`${BASE}/n1/arrival-status`)

    expect(overlayWarnLines()).toEqual([
      `Overlay high-risk-plants at pin ${overlay.pin}: ledger guard-redirect on page arrival-status, notification n1, real status 302`
    ])
  })

  it('records a posted placeholder under the prototype answering for the field', async () => {
    const { browser, overlay } = await setUp([takenRadiosDroppingDateField()])

    await postArrivalStatus(browser)

    expect(ledgerOf(overlay)).toEqual([
      {
        kind: 'placeholder',
        page: 'arrival-status',
        detail: 'arrivalDate',
        count: 1
      }
    ])
  })

  it('records an answer kept in the Kit session because the real form has no field for it', async () => {
    const { browser, overlay } = await setUp([takenForm()])

    await browser.post(
      `${BASE}/n1/arrival-status`,
      'arrivalStatus=already-arrived&note=kept&action=continue',
      FORM
    )

    expect(ledgerOf(overlay)).toEqual([
      {
        kind: 'kit-only-answer',
        page: 'arrival-status',
        detail: 'note',
        count: 1
      }
    ])
    expect(readLedger(overlay)[0].fields).toEqual(['note'])
  })

  it('records the answers a new page stores as not built yet', async () => {
    const { browser, overlay } = await setUp([takenRadios(), addedRadios()])
    await browser.post(
      `${BASE}/n1/arrival-status`,
      'arrivalStatus=already-arrived',
      FORM
    )

    await browser.post(`${BASE}/n1/extra-question`, 'extraQuestion=a', FORM)

    expect(ledgerOf(overlay)).toContainEqual({
      kind: 'kit-only-answer',
      page: 'extra-question',
      detail: 'extraQuestion',
      count: 1
    })
  })

  it('records a taken page the real service sent on to another page as a guard redirect', async () => {
    const { browser, overlay, frontend } = await setUp([takenRadios()])
    frontend.journeyPage.redirectGetsTo = `${BASE}/n1/commodity-type`

    await browser.get(`${BASE}/n1/arrival-status`)

    expect(ledgerOf(overlay)).toEqual([
      {
        kind: 'guard-redirect',
        page: 'arrival-status',
        detail: 'commodity-type',
        count: 1
      }
    ])
  })
})
