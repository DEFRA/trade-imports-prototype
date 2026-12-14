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
  radiosMarkdown
} = require('../../../test-support/overlay-folder')
const {
  makeTempDir,
  removeTempDir
} = require('../../../test-support/content-folder')

const BASE = '/high-risk-plants/notifications'
const FORM = 'application/x-www-form-urlencoded'

const closers = []
const tempDirs = []

const checkoutWithGovukFrontend = () => {
  const checkoutDir = makeTempDir('checkout')
  tempDirs.push(checkoutDir)
  fs.mkdirSync(path.join(checkoutDir, 'node_modules'))
  fs.symlinkSync(
    path.dirname(require.resolve('govuk-frontend/package.json')),
    path.join(checkoutDir, 'node_modules', 'govuk-frontend')
  )
  const inventoryFile = path.join(checkoutDir, 'inventory.json')
  fs.writeFileSync(
    inventoryFile,
    JSON.stringify([
      { id: 'arrival-status', slug: 'arrival-status' },
      { id: 'arrival-details', slug: 'arrival-details' }
    ])
  )
  return { checkoutDir, inventoryFile }
}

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

const addedRadios = () => ({
  id: 'extra-question',
  yaml: 'field: extraQuestion\nafter: arrival-status',
  markdown: radiosMarkdown('Added heading', 'extraQuestion', ['a', 'b'])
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
    port: frontend.port,
    overlaysDir,
    ...checkoutWithGovukFrontend()
  }
  const app = await startKitLikeApp([overlay])
  closers.push(app.close)
  return { frontend, overlaysDir, browser: browserAt(app.origin) }
}

beforeEach(() => {
  vi.spyOn(console, 'log').mockImplementation(() => {})
  vi.spyOn(console, 'warn').mockImplementation(() => {})
})

afterEach(async () => {
  await Promise.all(closers.splice(0).map((close) => close()))
  tempDirs.splice(0).forEach(removeTempDir)
  vi.restoreAllMocks()
})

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
    const { browser, frontend } = await setUp([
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
    ])

    await browser.post(
      `${BASE}/n1/arrival-status`,
      'arrivalStatus=already-arrived',
      FORM
    )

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
