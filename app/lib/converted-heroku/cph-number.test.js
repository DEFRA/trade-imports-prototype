import { afterEach, describe, expect, it, vi } from 'vitest'
import {
  expectOneLog,
  journeyContext
} from '../../../test-support/converted-journey-context'
import { contextForPage } from '../../../test-support/heroku-first-notification-context'

const { cphNumberPageOf } = require('./cph-number')

const cphNumberPage = cphNumberPageOf()

const saved = (body, data = {}) => {
  const ctx = contextForPage('cph-number', { body, data })
  const outcome = cphNumberPage.validate(ctx)
  cphNumberPage.process(ctx, outcome.value)
  return { ctx, outcome, data: ctx.data }
}

const partsBody = (county, parish, holding) => ({
  'cphNumber-county': county,
  'cphNumber-parish': parish,
  'cphNumber-holding': holding
})

describe('cph number', () => {
  afterEach(() => vi.restoreAllMocks())

  it('stores the three parts as one number and logs nothing', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})

    const { outcome, data } = saved(partsBody('12', '345', '6789'))

    expect(outcome.ok).toBe(true)
    expect(data.cphNumber).toBe('12/345/6789')
    expect(warn).not.toHaveBeenCalled()
  })

  it('stores an empty number and warns once, with no error, when a part is missing', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})

    const { ctx, outcome, data } = saved(partsBody('12', '345', ''), {
      cphNumber: '1/2/3'
    })

    expect(outcome.ok).toBe(true)
    expect(data.cphNumber).toBe('')
    expectOneLog(
      warn,
      'CPH number parts do not form a number, stored empty',
      {},
      ctx
    )
  })

  it('stores an empty number when the parts are not digits', () => {
    vi.spyOn(console, 'warn').mockImplementation(() => {})

    const { data } = saved(partsBody('ab', 'c', 'd'))

    expect(data.cphNumber).toBe('')
  })

  it('stores an empty number and logs nothing when every part is blank', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})

    const { data } = saved(partsBody('', '', ''))

    expect(data.cphNumber).toBe('')
    expect(warn).not.toHaveBeenCalled()
  })

  it('shows the stored number as its three parts', () => {
    const ctx = contextForPage('cph-number', {
      data: { cphNumber: '12/345/6789' }
    })
    const model = {}

    cphNumberPage.get(ctx, model)

    expect(model.cphNumberParts).toEqual({
      county: '12',
      parish: '345',
      holding: '6789'
    })
  })

  it('shows three empty parts when no number is stored', () => {
    const model = {}

    cphNumberPage.get(contextForPage('cph-number', { data: {} }), model)

    expect(model.cphNumberParts).toEqual({
      county: '',
      parish: '',
      holding: ''
    })
  })
})

describe('cph number with save and return', () => {
  const signInJourney = journeyContext('sign-in-to-dashboard')
  const page = cphNumberPageOf({ offersSaveAndReturn: true })
  const overviewAddress = signInJourney.pageAddressOf('notification-hub')

  it('offers the notification overview to return or cancel to', () => {
    const model = {}

    page.get(signInJourney.contextForPage('cph-number', { data: {} }), model)

    expect(model.overviewAddress).toBe(overviewAddress)
  })

  it('stores the number and returns to the overview on save and return', () => {
    const ctx = signInJourney.contextForPage('cph-number', {
      body: { ...partsBody('12', '345', '6789'), action: 'hub' },
      data: {}
    })

    const outcome = page.process(ctx, page.validate(ctx).value)

    expect(ctx.data.cphNumber).toBe('12/345/6789')
    expect(outcome).toEqual({ redirect: overviewAddress })
  })
})
