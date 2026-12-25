import { describe, expect, it } from 'vitest'
import {
  journeyContext,
  templateBeingMadeSession
} from '../../../test-support/converted-journey-context'

const { arrivalDetailsPage } = require('./arrival-details')

const { contextForPage } = journeyContext('import-notification')

describe('the arrival page', () => {
  it('leaves the arrival date out of the arrival page, and stores none', () => {
    const data = templateBeingMadeSession({ arrivalDateAtPort: '1 May 2027' })
    const ctx = contextForPage('arrival-details', {
      data,
      body: { arrivalDateAtPort: '2 May 2027', meansOfTransport: '' }
    })
    const model = {}

    arrivalDetailsPage.get(ctx, model)
    arrivalDetailsPage.process(ctx, {
      answers: { arrivalDateAtPort: '2 May 2027' }
    })

    expect(model.asksArrivalDate).toBe(false)
    expect(data.arrivalDateAtPort).toBeNull()
  })

  it('asks the arrival date out of the mode', () => {
    const model = {}

    arrivalDetailsPage.get(contextForPage('arrival-details'), model)

    expect(model.asksArrivalDate).toBe(true)
  })
})
