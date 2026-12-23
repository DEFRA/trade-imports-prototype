import { describe, expect, it } from 'vitest'

const { USAGE, parseWalkthroughArgs, handoffOf } = require('./options')

describe('walkthrough options', () => {
  it('walks every journey and opens the demo page with no options', () => {
    expect(parseWalkthroughArgs([])).toEqual({
      options: {
        journeys: [],
        handoff: null,
        pairId: null,
        open: true,
        show: false,
        compare: false,
        fast: false,
        ci: false,
        help: false
      },
      problems: []
    })
  })

  it('reads --compare as a fast walk that opens no demo page', () => {
    const { options, problems } = parseWalkthroughArgs(['--compare'])

    expect({
      compare: options.compare,
      fast: options.fast,
      open: options.open,
      problems
    }).toEqual({ compare: true, fast: true, open: false, problems: [] })
  })

  it.each(['--handoff', '--journey', '--show'])(
    'refuses --compare given with %s, naming that flag',
    (flag) => {
      const withValue = {
        '--handoff': ['--handoff', 'handoff/apply-juggling-licence/2026-10-23'],
        '--journey': ['--journey', 'heroku'],
        '--show': ['--show']
      }[flag]

      const { problems } = parseWalkthroughArgs(['--compare', ...withValue])

      expect(problems).toContain(
        `--compare walks pairs of the conversion-check record, so it cannot go with ${flag}.`
      )
    }
  )

  it('reads --pair with --compare as the one pair to compare', () => {
    const { options, problems } = parseWalkthroughArgs([
      '--compare',
      '--pair',
      'import-notification'
    ])

    expect({ pairId: options.pairId, problems }).toEqual({
      pairId: 'import-notification',
      problems: []
    })
  })

  it('refuses --pair without --compare', () => {
    expect(
      parseWalkthroughArgs(['--pair', 'import-notification']).problems
    ).toEqual([
      '--pair names a pair of the conversion-check record to compare, so it only goes with --compare.'
    ])
  })

  it('says what is wrong with a --pair that has no id', () => {
    expect(parseWalkthroughArgs(['--compare', '--pair']).problems).toEqual([
      '--pair needs a pair id after it, like --pair import-notification.'
    ])
  })

  it('takes journey ids from repeated and comma separated values, once each', () => {
    const { options } = parseWalkthroughArgs([
      '--journey',
      'a,b',
      '--journey=b',
      '--journey',
      'heroku'
    ])

    expect(options.journeys).toEqual(['a', 'b', 'heroku'])
  })

  it('reads each flag', () => {
    const { options } = parseWalkthroughArgs(['--fast', '--no-open', '--show'])

    expect(options).toMatchObject({ fast: true, open: false, show: true })
  })

  it('never opens the demo page on a CI run', () => {
    const { options } = parseWalkthroughArgs(['--ci'])

    expect(options).toMatchObject({ ci: true, open: false })
  })

  it('says what is wrong with a --journey that has no id', () => {
    expect(parseWalkthroughArgs(['--journey']).problems).toEqual([
      '--journey needs a journey id after it, like --journey apply-juggling-licence.'
    ])
  })

  it('reads a handoff tag on its own', () => {
    const { options, problems } = parseWalkthroughArgs([
      '--handoff',
      'handoff/apply-juggling-licence/2026-10-23'
    ])

    expect({ problems, handoff: options.handoff }).toEqual({
      problems: [],
      handoff: 'handoff/apply-juggling-licence/2026-10-23'
    })
  })

  it('refuses a tag that is not handoff/<journey>/<date>', () => {
    expect(parseWalkthroughArgs(['--handoff', 'v1.2.3']).problems).toEqual([
      '"v1.2.3" is not a handoff tag. A tag reads handoff/<journey>/<YYYY-MM-DD>.'
    ])
  })

  it('refuses a handoff that is also given a journey', () => {
    expect(
      parseWalkthroughArgs([
        '--handoff',
        'handoff/a-journey/2026-10-23',
        '--journey',
        'other'
      ]).problems
    ).toEqual([
      '--handoff walks the journey its tag names, so it cannot go with --journey.'
    ])
  })

  it('says what is wrong with an option it does not know', () => {
    expect(parseWalkthroughArgs(['--all']).problems).toEqual([
      '"--all" is not an option walkthrough knows.'
    ])
  })

  it('names --set as an option it does not know, with its value', () => {
    expect(
      parseWalkthroughArgs([
        '--handoff',
        'handoff/a-journey/2026-10-23',
        '--set',
        'a-set'
      ]).problems
    ).toEqual([
      '"--set" is not an option walkthrough knows.',
      '"a-set" is not an option walkthrough knows.'
    ])
  })

  it('says what is wrong with a --handoff that has no tag', () => {
    expect(parseWalkthroughArgs(['--handoff']).problems).toEqual([
      '--handoff needs a tag after it, like --handoff handoff/apply-juggling-licence/2026-10-23.'
    ])
  })

  it('keeps the last tag when --handoff is repeated', () => {
    const { options, problems } = parseWalkthroughArgs([
      '--handoff',
      'handoff/a-journey/2026-10-22',
      '--handoff',
      'handoff/a-journey/2026-10-23'
    ])

    expect({ problems, handoff: options.handoff }).toEqual({
      problems: [],
      handoff: 'handoff/a-journey/2026-10-23'
    })
  })
})

describe('the walkthrough usage', () => {
  it('starts every option description and continuation line at column 26', () => {
    const usageLines = USAGE.split('\n')
    const optionLines = usageLines.slice(usageLines.indexOf('Options:') + 1)

    const descriptionStarts = optionLines.map((line) =>
      line.search(/\S/) === 2
        ? line.search(/(?<=\S {2,})\S/)
        : line.search(/\S/)
    )

    expect(new Set(descriptionStarts)).toEqual(new Set([25]))
  })
})

describe('handoffOf', () => {
  it('gives the journey and the date of a handoff tag', () => {
    expect(handoffOf('handoff/j/2026-10-23')).toEqual({
      journeyId: 'j',
      date: '2026-10-23'
    })
  })
})
