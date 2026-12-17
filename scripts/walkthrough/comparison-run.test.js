import fs from 'node:fs'
import path from 'node:path'
import { afterEach, describe, expect, it } from 'vitest'

const {
  capturedPage,
  comparisonReport,
  picturePng
} = require('../../test-support/comparison-captures')
const { trackTempDirs } = require('../../test-support/content-folder')
const {
  readConversionRecord,
  writeDecision
} = require('../../app/lib/heroku/conversion-check')
const { finishComparison } = require('./comparison-run')

const { tempDir, removeAll } = trackTempDirs()

afterEach(() => removeAll())

const startPage = capturedPage({ path: '/start', text: 'Start' })
const addressPage = capturedPage({ path: '/address', text: 'Address' })
const donePage = capturedPage({ path: '/done', text: 'Done' })
const rewordedAddressPage = capturedPage({
  path: '/address',
  text: 'Your address'
})

const story = (overrides = {}) => ({
  pairId: 'notification',
  slug: 'standard-walk',
  walk: 'Standard walk',
  name: 'Standard walk',
  lifted: [startPage, addressPage, donePage],
  converted: [startPage, rewordedAddressPage, donePage],
  ...overrides
})

const runComparison = ({ stories, decisions = [] }) => {
  const recordFile = path.join(tempDir('record'), 'conversion-check.json')
  fs.writeFileSync(recordFile, JSON.stringify({ pairs: [], decisions }))
  const resultDir = path.join(tempDir('result'), 'conversion-check')
  const lines = []
  const info = console.info
  console.info = (line) => lines.push(line)
  let status
  try {
    status = finishComparison({
      report: comparisonReport({ folder: tempDir('report'), stories }),
      recordFile,
      resultDir,
      ranAt: '2026-12-17T09:00:00.000Z'
    })
  } finally {
    console.info = info
  }
  return { status, lines, recordFile, resultDir }
}

const resultIn = (resultDir) =>
  JSON.parse(fs.readFileSync(path.join(resultDir, 'result.json'), 'utf8'))

describe('finishing a comparison run', () => {
  it('writes each page outcome and the three pictures of the page that failed, prints one summary line for the pair and exits non-zero', () => {
    const { status, lines, resultDir } = runComparison({ stories: [story()] })

    expect(status).toBe(1)
    expect(lines).toEqual([
      'notification: 2 passed, 0 accepted, 0 sent back, 1 undecided, 0 missing, 0 sides failed.'
    ])
    const { pages } = resultIn(resultDir)
    expect(
      pages.map(({ step, outcome, reason }) => ({ step, outcome, reason }))
    ).toEqual([
      { step: 1, outcome: 'passed', reason: undefined },
      { step: 2, outcome: 'failed', reason: 'text' },
      { step: 3, outcome: 'passed', reason: undefined }
    ])
    expect(pages[1]).toMatchObject({
      pairId: 'notification',
      walk: 'Standard walk',
      pageId: 'standard-walk-step-2',
      liftedPath: '/address',
      liftedText: 'Address',
      convertedText: 'Your address',
      pictures: {
        lifted: 'standard-walk-step-2-lifted.png',
        converted: 'standard-walk-step-2-converted.png',
        difference: 'standard-walk-step-2-difference.png'
      }
    })
    expect(fs.readdirSync(path.join(resultDir, 'notification')).sort()).toEqual(
      [
        'standard-walk-step-2-converted.png',
        'standard-walk-step-2-difference.png',
        'standard-walk-step-2-lifted.png'
      ]
    )
  })

  it('exits 0 when the one page that failed was accepted by a kept decision', () => {
    const first = runComparison({ stories: [story()] })
    const failed = resultIn(first.resultDir).pages[1]
    const decisionFile = path.join(tempDir('decided'), 'conversion-check.json')
    fs.writeFileSync(decisionFile, JSON.stringify({ pairs: [], decisions: [] }))
    writeDecision({
      file: decisionFile,
      page: failed,
      outcome: 'accepted',
      decidedOn: '2026-12-16'
    })

    const second = runComparison({
      stories: [story()],
      decisions: readConversionRecord(decisionFile).decisions
    })

    expect(second.status).toBe(0)
    expect(second.lines).toEqual([
      'notification: 2 passed, 1 accepted, 0 sent back, 0 undecided, 0 missing, 0 sides failed.'
    ])
  })

  it('exits non-zero when the failed page was sent back', () => {
    const first = runComparison({ stories: [story()] })
    const decisionFile = path.join(tempDir('decided'), 'conversion-check.json')
    fs.writeFileSync(decisionFile, JSON.stringify({ pairs: [], decisions: [] }))
    writeDecision({
      file: decisionFile,
      page: resultIn(first.resultDir).pages[1],
      outcome: 'sentBack',
      decidedOn: '2026-12-16'
    })

    const second = runComparison({
      stories: [story()],
      decisions: readConversionRecord(decisionFile).decisions
    })

    expect(second.status).toBe(1)
    expect(second.lines[0]).toContain('1 sent back, 0 undecided')
  })

  it('exits 0 when every page passed', () => {
    const { status, lines } = runComparison({
      stories: [story({ converted: [startPage, addressPage, donePage] })]
    })

    expect(status).toBe(0)
    expect(lines).toEqual([
      'notification: 3 passed, 0 accepted, 0 sent back, 0 undecided, 0 missing, 0 sides failed.'
    ])
  })

  it('exits non-zero and counts a page one side never reached as missing', () => {
    const { status, lines } = runComparison({
      stories: [story({ converted: [startPage, addressPage] })]
    })

    expect(status).toBe(1)
    expect(lines).toEqual([
      'notification: 2 passed, 0 accepted, 0 sent back, 0 undecided, 1 missing, 0 sides failed.'
    ])
  })

  it('exits non-zero and names the side whose walk failed', () => {
    const { status, lines } = runComparison({
      stories: [
        story({
          converted: [startPage, addressPage, donePage],
          sideFailures: [
            {
              side: 'converted',
              detail: 'unreachable | /converted/start answered 500'
            }
          ]
        })
      ]
    })

    expect(status).toBe(1)
    expect(lines).toEqual([
      [
        'notification: 3 passed, 0 accepted, 0 sent back, 0 undecided, 0 missing, 1 sides failed.',
        '  Standard walk: the converted side failed: unreachable | /converted/start answered 500'
      ].join('\n')
    ])
  })

  it('writes the side whose walk failed into the result, beside the pages', () => {
    const { resultDir } = runComparison({
      stories: [
        story({
          converted: [startPage, addressPage, donePage],
          sideFailures: [
            {
              side: 'converted',
              detail: 'unreachable | /converted/start answered 500'
            }
          ]
        })
      ]
    })

    expect(resultIn(resultDir).sideFailures).toEqual([
      {
        pair: 'notification',
        walk: 'Standard walk',
        postcode: null,
        side: 'converted',
        detail: 'unreachable | /converted/start answered 500'
      }
    ])
  })

  it('tells the postcode stories of one walk apart by the postcode they typed', () => {
    const { resultDir } = runComparison({
      stories: [
        story({
          slug: 'postcode-lookup-postcode-sw1a-2aa',
          walk: 'Postcode lookup',
          postcode: 'SW1A 2AA',
          lifted: [capturedPage({ picture: picturePng({ blackPixels: 10 }) })],
          converted: [capturedPage()]
        })
      ]
    })

    expect(resultIn(resultDir).pages).toEqual([
      expect.objectContaining({
        postcode: 'SW1A 2AA',
        pageId: 'postcode-lookup-postcode-sw1a-2aa-step-1',
        reason: 'picture'
      })
    ])
  })

  it('exits 1 and says why when Playwright wrote no report', () => {
    const errors = []
    const error = console.error
    console.error = (line) => errors.push(line)
    let status
    try {
      status = finishComparison({
        report: null,
        recordFile: 'unused',
        resultDir: 'unused'
      })
    } finally {
      console.error = error
    }

    expect({ status, errors }).toEqual({
      status: 1,
      errors: [expect.stringContaining('Playwright wrote no report')]
    })
  })
})
