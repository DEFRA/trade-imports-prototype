import { describe, expect, it } from 'vitest'

const { exitCodeOf, readVerdict, summaryLines } = require('./verdict')

const spec = ({ title, status = 'expected', annotations = [], error }) => ({
  title,
  tests: [
    {
      status,
      annotations,
      results: [
        {
          duration: 1000,
          errors: error ? [{ message: error }] : [],
          annotations: []
        }
      ]
    }
  ]
})

const reportOf = (...specs) => ({
  suites: [{ title: 'A journey', specs, suites: [] }]
})

const journeyAnnotations = [{ type: 'Journey', description: 'a-journey' }]

const verdictOf = (story) => readVerdict(reportOf(spec(story)))

const storyOf = (verdict) => verdict.journeys[0].stories[0]

describe('the verdict of a run', () => {
  it('is a crash with a plain reason, and exits 1, when Playwright wrote no report', () => {
    const verdict = readVerdict(null)

    expect(verdict.crashed).toBe(true)
    expect(verdict.reason).toMatch(/wrote no report/)
    expect(exitCodeOf(verdict)).toBe(1)
  })

  it('is a crash, and exits 1, when the report holds an error of its own', () => {
    const verdict = readVerdict({
      suites: [],
      errors: [{ message: '\u001b[31mThe server did not start\u001b[39m' }]
    })

    expect(verdict.reason).toBe(
      'The walkthroughs could not run: The server did not start'
    )
    expect(exitCodeOf(verdict)).toBe(1)
  })

  it('is a crash when nothing ran although there were journeys to walk', () => {
    const verdict = readVerdict({ suites: [] }, { expectedJourneys: ['a'] })

    expect(verdict.reason).toMatch(/No walkthrough ran/)
  })

  it('reads the number of pages a story reached from its annotation', () => {
    const verdict = verdictOf({
      title: 'Counted',
      annotations: [
        ...journeyAnnotations,
        { type: 'Pages reached', description: '14' }
      ]
    })

    expect(storyOf(verdict).pagesReached).toBe(14)
  })

  it('reads a story that reached its end as walked and exits 0', () => {
    const verdict = verdictOf({
      title: 'Standard',
      annotations: journeyAnnotations
    })

    expect(storyOf(verdict)).toMatchObject({
      outcome: 'walked',
      journeyId: 'a-journey'
    })
    expect(exitCodeOf(verdict)).toBe(0)
  })

  it('reads a story that reached the page cap as walked, capped, with the page and the cap, and exits 0', () => {
    const verdict = verdictOf({
      title: 'Endless',
      annotations: [
        ...journeyAnnotations,
        { type: 'Walked, capped', description: 'Check your answers | 60' }
      ]
    })

    expect(storyOf(verdict)).toMatchObject({
      outcome: 'capped',
      page: 'Check your answers',
      cap: 60
    })
    expect(exitCodeOf(verdict)).toBe(0)
  })

  it('reads a story whose page refused its answers as failed, with the page and the cause, and exits 0', () => {
    const verdict = verdictOf({
      title: 'Refused',
      status: 'unexpected',
      annotations: [
        ...journeyAnnotations,
        { type: 'Failed', description: 'refused | Years: Enter a number' }
      ]
    })

    expect(storyOf(verdict)).toMatchObject({
      outcome: 'failed',
      cause: 'refused',
      detail: 'Years: Enter a number'
    })
    expect(exitCodeOf(verdict)).toBe(0)
  })

  it('reads a story with an unreachable page as failed, with the cause, and exits 0', () => {
    const verdict = verdictOf({
      title: 'Unreachable',
      status: 'unexpected',
      annotations: [
        ...journeyAnnotations,
        { type: 'Failed', description: 'unreachable | /x answered 404' }
      ]
    })

    expect(storyOf(verdict)).toMatchObject({
      outcome: 'failed',
      cause: 'unreachable',
      detail: '/x answered 404'
    })
    expect(exitCodeOf(verdict)).toBe(0)
  })

  it('reads a story whose source could not be read as failed, with that reason, and exits 0', () => {
    const verdict = verdictOf({
      title: 'Unreadable',
      status: 'unexpected',
      annotations: [
        ...journeyAnnotations,
        { type: 'Failed', description: 'unreadable | no example notification' }
      ]
    })

    expect(storyOf(verdict)).toMatchObject({
      outcome: 'failed',
      cause: 'unreadable',
      detail: 'no example notification'
    })
    expect(exitCodeOf(verdict)).toBe(0)
  })

  it('reads a story that failed with no annotation as failed, with the first line of its error', () => {
    const verdict = verdictOf({
      title: 'Broke',
      status: 'unexpected',
      annotations: journeyAnnotations,
      error: 'Something broke\nmore detail'
    })

    expect(storyOf(verdict)).toMatchObject({
      outcome: 'failed',
      cause: 'other',
      detail: 'Something broke'
    })
  })

  it('carries what the story noted and the pages it reached by default', () => {
    const verdict = verdictOf({
      title: 'Noted',
      annotations: [
        ...journeyAnnotations,
        { type: 'Noted', description: 'Page: a script failed' },
        { type: 'Answered by default', description: 'transporter: first' },
        { type: 'Reached added page', description: 'extra-question' }
      ]
    })

    expect(storyOf(verdict)).toMatchObject({
      notes: ['Page: a script failed'],
      answeredByDefault: ['transporter: first'],
      reachedAddedPages: ['extra-question']
    })
  })
})

describe('the summary of a verdict', () => {
  it('counts the stories walked and says in plain English what each failed and capped story came to', () => {
    const verdict = readVerdict(
      reportOf(
        spec({ title: 'Fine', annotations: journeyAnnotations }),
        spec({
          title: 'Refused',
          status: 'unexpected',
          annotations: [
            ...journeyAnnotations,
            { type: 'Failed', description: 'refused | Years: Enter a number' }
          ]
        }),
        spec({
          title: 'Endless',
          annotations: [
            ...journeyAnnotations,
            { type: 'Walked, capped', description: 'Last page | 60' }
          ]
        })
      )
    )

    expect(summaryLines(verdict)).toEqual([
      'A journey: 2 of 3 stories walked.',
      "  'Refused' failed because a page refused its answers: Years: Enter a number",
      "  'Endless' reached the page cap of 60 at 'Last page'. Every page it reached took its answers."
    ])
  })

  it('is the reason of a crash', () => {
    expect(summaryLines(readVerdict(null))).toEqual([
      expect.stringMatching(/wrote no report/)
    ])
  })
})
