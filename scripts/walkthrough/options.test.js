import { describe, expect, it } from 'vitest'

const { parseWalkthroughArgs, handoffOf } = require('./options')

describe('walkthrough options', () => {
  it('walks every journey and opens the demo page with no options', () => {
    expect(parseWalkthroughArgs([])).toEqual({
      options: {
        journeys: [],
        handoff: null,
        set: null,
        open: true,
        show: false,
        fast: false,
        ci: false,
        help: false
      },
      problems: []
    })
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

  it('reads a handoff tag with the set to compare it with', () => {
    const { options, problems } = parseWalkthroughArgs([
      '--handoff',
      'handoff/apply-juggling-licence/2026-10-23',
      '--set=high-risk-plants'
    ])

    expect({ problems, handoff: options.handoff, set: options.set }).toEqual({
      problems: [],
      handoff: 'handoff/apply-juggling-licence/2026-10-23',
      set: 'high-risk-plants'
    })
  })

  it('refuses a tag that is not handoff/<journey>/<date>', () => {
    expect(
      parseWalkthroughArgs(['--handoff', 'v1.2.3', '--set', 'a-set']).problems
    ).toEqual([
      '"v1.2.3" is not a handoff tag. A tag reads handoff/<journey>/<YYYY-MM-DD>.'
    ])
  })

  it('refuses a handoff with no set', () => {
    expect(
      parseWalkthroughArgs(['--handoff', 'handoff/a-journey/2026-10-23'])
        .problems
    ).toEqual(['--handoff needs --set, the real set to compare it with.'])
  })

  it('refuses a handoff that is also given a journey', () => {
    expect(
      parseWalkthroughArgs([
        '--handoff',
        'handoff/a-journey/2026-10-23',
        '--set',
        'a-set',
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

  it('refuses a set given without a handoff', () => {
    expect(parseWalkthroughArgs(['--set', 'a-set']).problems).toEqual([
      '--set only goes with --handoff.'
    ])
  })

  it('says what is wrong with a --handoff that has no tag', () => {
    expect(parseWalkthroughArgs(['--handoff']).problems).toEqual([
      '--handoff needs a tag after it, like --handoff handoff/apply-juggling-licence/2026-10-23.'
    ])
  })

  it('says what is wrong with a --set that has no set', () => {
    expect(parseWalkthroughArgs(['--set']).problems).toEqual([
      '--set needs a set after it, like --set high-risk-plants.'
    ])
  })

  it('keeps the last tag when --handoff is repeated', () => {
    const { options, problems } = parseWalkthroughArgs([
      '--handoff',
      'handoff/a-journey/2026-10-22',
      '--handoff',
      'handoff/a-journey/2026-10-23',
      '--set',
      'a-set'
    ])

    expect({ problems, handoff: options.handoff }).toEqual({
      problems: [],
      handoff: 'handoff/a-journey/2026-10-23'
    })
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
