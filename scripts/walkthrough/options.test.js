import { describe, expect, it } from 'vitest'

const { parseWalkthroughArgs } = require('./options')

describe('walkthrough options', () => {
  it('walks every journey and opens the demo page with no options', () => {
    expect(parseWalkthroughArgs([])).toEqual({
      options: {
        journeys: [],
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

  it('says what is wrong with an option it does not know', () => {
    expect(parseWalkthroughArgs(['--all']).problems).toEqual([
      '"--all" is not an option walkthrough knows.'
    ])
  })
})
