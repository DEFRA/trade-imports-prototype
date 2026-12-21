import { describe, expect, it } from 'vitest'
import {
  journeyContext,
  useFixedClock
} from '../../../test-support/converted-journey-context'
import {
  exampleByReference,
  exampleRecordOf,
  listedExamples
} from './notification-examples'

const { pageWordsOf } = journeyContext('sign-in-to-dashboard')

const dashboardWords = () => pageWordsOf('live-animals').dashboard

describe('the example notifications', () => {
  useFixedClock()

  it('dates a submitted example before its arrival and no later than yesterday', () => {
    const example = listedExamples({}, dashboardWords()).find(
      ({ reviewVariant }) => reviewVariant === 'submitted'
    )

    expect(new Date(example.dateSubmitted).getTime()).toBeLessThanOrEqual(
      new Date(2026, 11, 16).getTime()
    )
    expect(new Date(example.dateSubmitted).getTime()).toBeLessThan(
      new Date(example.arrivalDate).getTime()
    )
  })

  it('gives no record of an example that is being amended', () => {
    const amendExample = listedExamples({}, dashboardWords()).find(
      ({ isAmend }) => isAmend
    )

    expect(
      exampleByReference({}, dashboardWords(), amendExample.reference)
    ).toEqual(amendExample)
    expect(
      exampleRecordOf({}, dashboardWords(), amendExample.reference)
    ).toBeUndefined()
  })
})
