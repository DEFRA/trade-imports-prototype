import { afterEach, beforeAll, describe, expect, it } from 'vitest'
import { load } from 'cheerio'

const { trackTempDirs } = require('../../../../test-support/content-folder')
const {
  writeHandoffStateFolder
} = require('../../../../test-support/handoff-state-file')
const { viewEngine } = require('../../../../test-support/view-engine')
const {
  withHandoffState
} = require('../../../lib/journey-engine/handoff-state')

const { tempDir, track, removeAll } = trackTempDirs()

afterEach(removeAll)

const handedOver = ({ id, on, changed }) => ({
  id,
  path: `/juggling/${id}`,
  on,
  tag: `handoff/juggling/${on}`,
  label: changed ? 'Changed since handoff' : 'Ready for development',
  changed,
  frozenUrl: `/handoffs/juggling/latest/${id}`,
  datedUrl: `/handoffs/juggling/${on}/${id}`
})

const START_PAGE = { id: 'start', on: '2026-10-23', changed: false }
const YEARS_PAGE = { id: 'years', on: '2026-10-24', changed: true }

const defaultState = {
  start: {
    realPage: { id: 'start', url: '/start' },
    maturity: 'agreed',
    signedOff: ['2026-11-03', '2026-11-10'],
    asBuilt: [
      { what: 'heading', built: 'Start now', designed: 'Begin' },
      { what: 'button', built: 'Continue', designed: 'Not on the page' }
    ]
  },
  years: { realPage: { id: 'years', url: '/years' }, asBuilt: [] }
}

const render = (state = defaultState) => {
  const stateDir = writeHandoffStateFolder('juggling', state)
  track(stateDir)
  const handoffs = withHandoffState(
    [handedOver(START_PAGE), handedOver(YEARS_PAGE)],
    'juggling',
    { stateDir }
  )
  return viewEngine({
    layoutDir: tempDir('layout'),
    govukMacros: {
      govukTag: 'tag',
      govukTable: 'table',
      govukDetails: 'details'
    }
  }).render('tools/includes/handoffs-table.html', {
    handoffs,
    journey: { id: 'juggling' },
    publicBaseUrl: 'https://example.test',
    canMarkHandoffs: false
  })
}

const textOf = (html) =>
  html
    .replace(/<[^>]+>/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/\s+/g, ' ')

const cellsOfRow = (html, pageId) => {
  const $ = load(html)
  const row = $('tbody tr')
    .filter((_, element) => $(element).find('.wall-card__id').text() === pageId)
    .first()
  return row
    .find('td')
    .toArray()
    .map((cell) => $(cell))
}

describe('the Ready for development table', () => {
  let html
  let text

  beforeAll(() => {
    html = render()
    text = textOf(html)
  })

  it('heads the table with its screen count', () => {
    expect(text).toContain('Ready for development (2 screens)')
  })

  it('shows the real page maturity and each signed-off date', () => {
    expect(text).toContain('agreed Signed off 2026-11-03 Signed off 2026-11-10')
  })

  it('lists each as-built difference with what, built and designed', () => {
    expect(text).toContain(
      'heading Built: Start now Designed: Begin button Built: Continue Designed: Not on the page'
    )
  })

  it('says a page with no differences was built as designed', () => {
    expect(text).toContain('This page was built as designed.')
  })

  it('shows the date each page was handed over', () => {
    expect([
      cellsOfRow(html, 'start')[2].text().trim(),
      cellsOfRow(html, 'years')[2].text().trim()
    ]).toEqual(['2026-10-23', '2026-10-24'])
  })

  it('shows the git tag of each handoff', () => {
    expect([
      cellsOfRow(html, 'start')[4].text().trim(),
      cellsOfRow(html, 'years')[4].text().trim()
    ]).toEqual(['handoff/juggling/2026-10-23', 'handoff/juggling/2026-10-24'])
  })

  it('labels a page as ready for development or as changed since handoff', () => {
    expect([
      cellsOfRow(html, 'start')[3].text().trim(),
      cellsOfRow(html, 'years')[3].text().trim()
    ]).toEqual(['Ready for development', 'Changed since handoff'])
  })

  it('frames each page as handed over on its dated address', () => {
    expect([
      cellsOfRow(html, 'start')[5].find('iframe').attr('src'),
      cellsOfRow(html, 'years')[5].find('iframe').attr('src')
    ]).toEqual([
      '/handoffs/juggling/2026-10-23/start?preview=1&embed=1',
      '/handoffs/juggling/2026-10-24/years?preview=1&embed=1'
    ])
  })

  it('starts the real page cell with a list, not a line break, when only a signed-off date is known', () => {
    const withoutMaturity = render({
      ...defaultState,
      start: {
        realPage: { id: 'start', url: '/start' },
        maturity: null,
        signedOff: ['2026-11-12'],
        asBuilt: []
      }
    })

    expect(cellsOfRow(withoutMaturity, 'start')[6].html().trim()).toMatch(
      /^<ul class="govuk-list">/
    )
  })
})
