import { describe, expect, it } from 'vitest'

const {
  capturedPage,
  picturePng
} = require('../../test-support/comparison-captures')
const { comparePages } = require('./compare-pages')

const compareOnePage = ({ lifted, converted }) =>
  comparePages({ lifted: [lifted], converted: [converted] })[0]

describe('comparing the pages two walks reached', () => {
  it('passes a page whose text and picture are identical', () => {
    const page = compareOnePage({
      lifted: capturedPage(),
      converted: capturedPage()
    })

    expect(page).toMatchObject({ outcome: 'passed', difference: 0 })
  })

  it('fails a page that differs by one word, and names the text as the reason', () => {
    const page = compareOnePage({
      lifted: capturedPage({ text: 'Where is it going?' }),
      converted: capturedPage({ text: 'Where is it going to?' })
    })

    expect(page).toMatchObject({
      outcome: 'failed',
      reason: 'text',
      liftedText: 'Where is it going?',
      convertedText: 'Where is it going to?'
    })
  })

  it('passes a page whose text differs only in the notification reference', () => {
    const page = compareOnePage({
      lifted: capturedPage({ text: 'Draft GBN-AG-26-ABC123 saved' }),
      converted: capturedPage({ text: 'Draft GBN-AG-26-Z9Y8X7 saved' })
    })

    expect(page.outcome).toBe('passed')
  })

  it('fails a page whose text differs in other words beside a notification reference', () => {
    const page = compareOnePage({
      lifted: capturedPage({ text: 'Draft GBN-AG-26-ABC123 saved' }),
      converted: capturedPage({ text: 'Draft GBN-AG-26-Z9Y8X7 kept' })
    })

    expect(page).toMatchObject({ outcome: 'failed', reason: 'text' })
  })

  it('fails a page with the same text whose picture differs by 2.5% of its pixels, and keeps three pictures', () => {
    const page = compareOnePage({
      lifted: capturedPage({ picture: picturePng({ blackPixels: 10 }) }),
      converted: capturedPage()
    })

    expect(page).toMatchObject({
      outcome: 'failed',
      reason: 'picture',
      difference: 0.025
    })
    expect(Object.keys(page.pictures)).toEqual([
      'lifted',
      'converted',
      'difference'
    ])
  })

  it('passes a page whose picture differs by 0.75% of its pixels', () => {
    const page = compareOnePage({
      lifted: capturedPage({ picture: picturePng({ blackPixels: 3 }) }),
      converted: capturedPage()
    })

    expect(page).toMatchObject({ outcome: 'passed', difference: 0.0075 })
  })

  it('counts the area one picture lacks as differing when the pictures are different heights', () => {
    const page = compareOnePage({
      lifted: capturedPage({ picture: picturePng({ height: 20 }) }),
      converted: capturedPage({ picture: picturePng({ height: 40 }) })
    })

    expect(page).toMatchObject({
      outcome: 'failed',
      reason: 'picture',
      difference: 0.5
    })
  })

  it('names a page the converted walk never reached as missing on the converted side', () => {
    const pages = comparePages({
      lifted: [capturedPage(), capturedPage({ path: '/next' })],
      converted: [capturedPage()]
    })

    expect(pages.map(({ outcome }) => outcome)).toEqual(['passed', 'missing'])
    expect(pages[1]).toEqual({
      step: 2,
      liftedPath: '/next',
      convertedPath: null,
      outcome: 'missing',
      reason: 'convertedMissing'
    })
  })

  it('still pairs the pages after a missing one by the order the walks reached them', () => {
    const first = capturedPage({ path: '/first', text: 'First' })
    const second = capturedPage({ path: '/second', text: 'Second' })
    const third = capturedPage({ path: '/third', text: 'Third' })

    const pages = comparePages({
      lifted: [first, second, third],
      converted: [second, third]
    })

    expect(
      pages.map(({ step, liftedPath, convertedPath, outcome }) => ({
        step,
        liftedPath,
        convertedPath,
        outcome
      }))
    ).toEqual([
      {
        step: 1,
        liftedPath: '/first',
        convertedPath: '/second',
        outcome: 'failed'
      },
      {
        step: 2,
        liftedPath: '/second',
        convertedPath: '/third',
        outcome: 'failed'
      },
      { step: 3, liftedPath: '/third', convertedPath: null, outcome: 'missing' }
    ])
  })
})
