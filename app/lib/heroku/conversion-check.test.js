import fs from 'node:fs'
import path from 'node:path'
import { afterEach, describe, expect, it } from 'vitest'

const { trackTempDirs } = require('../../../test-support/content-folder')
const {
  PICTURE_DIFFERENCE_LIMIT,
  isSameTextApartFromNotificationReferences,
  pageStatusOf,
  readConversionRecord,
  recordProblems,
  writeDecision
} = require('./conversion-check')

const { tempDir, removeAll } = trackTempDirs()

afterEach(() => removeAll())

const walk = {
  name: 'Standard walk',
  liftedStart: '/lifted/start',
  convertedStart: '/converted/start'
}

const failedPage = (overrides = {}) => ({
  pairId: 'notification',
  walk: 'Standard walk',
  postcode: null,
  step: 3,
  liftedPath: '/lifted/address',
  convertedPath: '/converted/address',
  outcome: 'failed',
  reason: 'text',
  liftedText: 'Address',
  convertedText: 'Your address',
  difference: 0.02,
  ...overrides
})

const recordFileHolding = (record) => {
  const file = path.join(tempDir('record'), 'conversion-check.json')
  fs.writeFileSync(file, JSON.stringify(record))
  return file
}

describe('the pairs in the record', () => {
  it('refuses a walk with no converted start path, naming the pair and the walk', () => {
    const { convertedStart, ...unfinished } = walk

    expect(
      recordProblems({
        pairs: [{ id: 'notification', walks: [unfinished] }],
        decisions: []
      })
    ).toEqual([
      'Pair "notification" walk "Standard walk" needs convertedStart to be a path that starts with "/".'
    ])
  })

  it('refuses a walk with no lifted start path, naming the pair and the walk', () => {
    const { liftedStart, ...unfinished } = walk

    expect(
      recordProblems({
        pairs: [{ id: 'notification', walks: [unfinished] }],
        decisions: []
      })
    ).toEqual([
      'Pair "notification" walk "Standard walk" needs liftedStart to be a path that starts with "/".'
    ])
  })

  it('refuses a pair whose id is not a plain name', () => {
    expect(
      recordProblems({ pairs: [{ id: '../x', walks: [walk] }], decisions: [] })
    ).toEqual([
      'A pair needs an id of letters, digits, "-" and "_", not "../x".'
    ])
  })

  it('refuses a pair with no walks', () => {
    expect(
      recordProblems({
        pairs: [{ id: 'notification', walks: [] }],
        decisions: []
      })
    ).toEqual(['Pair "notification" has no walks.'])
  })

  it('refuses a walk with no name', () => {
    const { name, ...unnamed } = walk

    expect(
      recordProblems({
        pairs: [{ id: 'notification', walks: [unnamed] }],
        decisions: []
      })
    ).toEqual(['Pair "notification" has a walk with no name.'])
  })

  it('refuses a walk whose postcodes are not a list', () => {
    expect(
      recordProblems({
        pairs: [
          {
            id: 'notification',
            walks: [{ ...walk, postcodes: 'SW1A 1AA' }]
          }
        ],
        decisions: []
      })
    ).toEqual([
      'Pair "notification" walk "Standard walk" needs postcodes to be a list.'
    ])
  })

  it('refuses a walk whose end path does not start with a slash', () => {
    expect(
      recordProblems({
        pairs: [
          {
            id: 'notification',
            walks: [{ ...walk, convertedEnd: 'answers' }]
          }
        ],
        decisions: []
      })
    ).toEqual([
      'Pair "notification" walk "Standard walk" needs convertedEnd to be a path that starts with "/".'
    ])
  })

  it('refuses a walk whose set-up walk lacks a path on either side, naming each one', () => {
    expect(
      recordProblems({
        pairs: [
          {
            id: 'notification',
            walks: [
              {
                ...walk,
                setUp: {
                  liftedStart: '/lifted/documents',
                  liftedEnd: '/lifted/addresses',
                  convertedStart: 'converted/documents'
                }
              }
            ]
          }
        ],
        decisions: []
      })
    ).toEqual([
      'Pair "notification" walk "Standard walk" needs setUp.convertedStart to be a path that starts with "/".',
      'Pair "notification" walk "Standard walk" needs setUp.convertedEnd to be a path that starts with "/".'
    ])
  })

  it.each([
    ['blank', ' '],
    ['an empty list', []],
    ['a list holding a blank', ['Review template', ' ']]
  ])('refuses a walk whose link to follow is %s', (_title, follow) => {
    expect(
      recordProblems({
        pairs: [{ id: 'notification', walks: [{ ...walk, follow }] }],
        decisions: []
      })
    ).toEqual([
      'Pair "notification" walk "Standard walk" needs follow to be the text of a link, or a list of them.'
    ])
  })

  it('refuses a walk whose button to press is blank', () => {
    expect(
      recordProblems({
        pairs: [{ id: 'notification', walks: [{ ...walk, press: ' ' }] }],
        decisions: []
      })
    ).toEqual([
      'Pair "notification" walk "Standard walk" needs press to be the text of a button.'
    ])
  })

  it('accepts a walk that names a button to press', () => {
    expect(
      recordProblems({
        pairs: [
          {
            id: 'notification',
            walks: [{ ...walk, press: 'Save and return to address page' }]
          }
        ],
        decisions: []
      })
    ).toEqual([])
  })

  it('accepts a walk that follows a list of links in turn', () => {
    expect(
      recordProblems({
        pairs: [
          {
            id: 'notification',
            walks: [{ ...walk, follow: ['Review template', 'Delete'] }]
          }
        ],
        decisions: []
      })
    ).toEqual([])
  })

  it('accepts a walk with a set-up walk on both sides and a link to follow', () => {
    expect(
      recordProblems({
        pairs: [
          {
            id: 'notification',
            walks: [
              {
                ...walk,
                follow: 'Remove',
                setUp: {
                  liftedStart: '/lifted/documents',
                  liftedEnd: '/lifted/addresses',
                  convertedStart: '/converted/documents',
                  convertedEnd: '/converted/addresses'
                }
              }
            ]
          }
        ],
        decisions: []
      })
    ).toEqual([])
  })

  it('accepts a pair whose walks name both start paths', () => {
    expect(
      recordProblems({
        pairs: [{ id: 'notification', walks: [walk] }],
        decisions: []
      })
    ).toEqual([])
  })
})

describe('writing a decision', () => {
  it('records the page, the outcome, the date and what it was made on, and keeps the pairs and the earlier decisions', () => {
    const pairs = [{ id: 'notification', walks: [walk] }]
    const earlier = failedPage({ step: 1 })
    const file = recordFileHolding({ pairs, decisions: [] })
    writeDecision({
      file,
      page: earlier,
      outcome: 'sentBack',
      decidedOn: '2026-12-16'
    })

    writeDecision({
      file,
      page: failedPage(),
      outcome: 'accepted',
      decidedOn: '2026-12-17'
    })

    const record = readConversionRecord(file)
    expect(record.pairs).toEqual(pairs)
    expect(record.decisions).toEqual([
      expect.objectContaining({ step: 1, outcome: 'sentBack' }),
      {
        pairId: 'notification',
        walk: 'Standard walk',
        postcode: null,
        step: 3,
        liftedPath: '/lifted/address',
        convertedPath: '/converted/address',
        outcome: 'accepted',
        decidedOn: '2026-12-17',
        madeOn: {
          liftedText: 'Address',
          convertedText: 'Your address',
          difference: 0.02
        }
      }
    ])
  })

  it('replaces the earlier decision on the same page', () => {
    const file = recordFileHolding({ pairs: [], decisions: [] })
    writeDecision({
      file,
      page: failedPage(),
      outcome: 'sentBack',
      decidedOn: '2026-12-16'
    })

    writeDecision({
      file,
      page: failedPage(),
      outcome: 'accepted',
      decidedOn: '2026-12-17'
    })

    expect(readConversionRecord(file).decisions).toEqual([
      expect.objectContaining({ outcome: 'accepted', decidedOn: '2026-12-17' })
    ])
  })

  it('refuses an outcome that is not a decision', () => {
    const file = recordFileHolding({ pairs: [], decisions: [] })

    expect(() =>
      writeDecision({
        file,
        page: failedPage(),
        outcome: 'maybe',
        decidedOn: '2026-12-17'
      })
    ).toThrow('"maybe" is not a decision: use accepted or sentBack.')
  })
})

describe('whether a kept decision still applies', () => {
  const decidedAs = (outcome) => {
    const file = recordFileHolding({ pairs: [], decisions: [] })
    writeDecision({
      file,
      page: failedPage(),
      outcome,
      decidedOn: '2026-12-16'
    })
    return readConversionRecord(file).decisions
  }

  it('keeps a page accepted while both texts are the same and the difference has grown by less than the limit', () => {
    const grown = failedPage({
      difference: 0.02 + PICTURE_DIFFERENCE_LIMIT / 2
    })

    expect(pageStatusOf(grown, decidedAs('accepted'))).toBe('accepted')
  })

  it('makes a page undecided again when the difference has grown by more than the limit', () => {
    const grown = failedPage({
      difference: 0.02 + PICTURE_DIFFERENCE_LIMIT * 2
    })

    expect(pageStatusOf(grown, decidedAs('accepted'))).toBe('undecided')
  })

  it('makes a page undecided again when the converted text has changed', () => {
    const reworded = failedPage({ convertedText: 'Your full address' })

    expect(pageStatusOf(reworded, decidedAs('accepted'))).toBe('undecided')
  })

  it('makes a page undecided again when the lifted text has changed', () => {
    const reworded = failedPage({ liftedText: 'Address line' })

    expect(pageStatusOf(reworded, decidedAs('accepted'))).toBe('undecided')
  })

  it('keeps a page accepted when only the notification references on it have changed since the decision', () => {
    const file = recordFileHolding({ pairs: [], decisions: [] })
    const pageShowing = (liftedReference, convertedReference) =>
      failedPage({
        liftedText: `Draft ${liftedReference} Address`,
        convertedText: `Draft ${convertedReference} Your address`
      })
    writeDecision({
      file,
      page: pageShowing('GBN-AG-26-074AYZ', 'GBN-AG-26-0N1W88'),
      outcome: 'accepted',
      decidedOn: '2026-12-16'
    })
    const decisions = readConversionRecord(file).decisions

    expect(
      pageStatusOf(
        pageShowing('GBN-AG-26-1Q2W3E', 'GBN-AG-26-9Z8X7C'),
        decisions
      )
    ).toBe('accepted')
  })

  it('keeps a page sent back as sent back, and not as passed or accepted', () => {
    expect(pageStatusOf(failedPage(), decidedAs('sentBack'))).toBe('sentBack')
  })

  it('leaves a page with no decision undecided, and a passed or missing page as it is', () => {
    expect([
      pageStatusOf(failedPage(), []),
      pageStatusOf({ outcome: 'passed' }, []),
      pageStatusOf({ outcome: 'missing' }, [])
    ]).toEqual(['undecided', 'passed', 'missing'])
  })
})

describe('comparing two page texts apart from notification references', () => {
  it.each([
    ['GBN-AG-26-074AYZ', 'GBN-AG-26-0N1W88'],
    ['GB.2026.7123456 - CHEDA', 'GB.2026.9876543 - CHEDA'],
    ['GB.2026.7123456-CHEDA', 'GB.2026.1111111-CHEDA']
  ])(
    'reads two texts that differ only in the notification references %s and %s as the same',
    (liftedReference, convertedReference) => {
      expect(
        isSameTextApartFromNotificationReferences(
          `Live animals - ${liftedReference} What are you importing?`,
          `Live animals - ${convertedReference} What are you importing?`
        )
      ).toBe(true)
    }
  )

  it('reads two texts that differ in a word beside a reference in the CHED format as different', () => {
    expect(
      isSameTextApartFromNotificationReferences(
        'Live animals - GB.2026.7123456 - CHEDA What are you importing?',
        'Germinal products - GB.2026.9876543 - CHEDA What are you importing?'
      )
    ).toBe(false)
  })

  it('reads two texts whose references in the CHED format differ only in their type suffix as different', () => {
    expect(
      isSameTextApartFromNotificationReferences(
        'Live animals - GB.2026.7123456 - CHEDA What are you importing?',
        'Live animals - GB.2026.7123456 - CHEDP What are you importing?'
      )
    ).toBe(false)
  })
})
