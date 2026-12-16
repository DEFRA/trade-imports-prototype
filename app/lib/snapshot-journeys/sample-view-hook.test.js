import { describe, expect, it } from 'vitest'

const { context } = require('./sample-view-hook')

const sampleView = { value1: 'CHEDP.GB.2026.0001234' }

const contextOf = ({ method, sample, data }) => ({
  req: { method },
  sample,
  data
})

describe('the sample view hook', () => {
  it('puts the page sample view in the data of a GET without changing the session', () => {
    const session = { arrivalStatus: 'arrived' }
    const ctx = contextOf({
      method: 'GET',
      sample: { sampleView },
      data: session
    })

    context(ctx)

    expect(ctx.data).toEqual({ arrivalStatus: 'arrived', sampleView })
    expect(session).toEqual({ arrivalStatus: 'arrived' })
  })

  it('leaves the data of a POST as the session', () => {
    const session = { arrivalStatus: 'arrived' }
    const ctx = contextOf({
      method: 'POST',
      sample: { sampleView },
      data: session
    })

    context(ctx)

    expect(ctx.data).toBe(session)
  })

  it('leaves the data of a page with no sample view as it is', () => {
    const session = { arrivalStatus: 'arrived' }
    const ctx = contextOf({ method: 'GET', sample: {}, data: session })

    context(ctx)

    expect(ctx.data).toBe(session)
  })
})
