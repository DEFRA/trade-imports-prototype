import { describe, expect, it } from 'vitest'
import {
  journeyContext,
  withLinkAddresses
} from '../../../test-support/converted-journey-context'

const { grossWeightPage } = require('./gross-weight')

const { contextForPage, pageLinksOf, pageWordsOf } = journeyContext(
  'sign-in-to-dashboard'
)

const { errors } = pageWordsOf('consignment-gross-weight')

const submitted = (body, data = {}) =>
  contextForPage('consignment-gross-weight', { body, data })

describe('the gross weight page', () => {
  it('refuses no weight with the page file error', () => {
    const result = grossWeightPage.validate(
      submitted({ action: 'continue', grossWeight: '  ' })
    )

    expect(result.errors.grossWeight.text).toBe(errors.grossWeight.missing)
  })

  it.each(['0', '-3', 'heavy', '1e999', 'Infinity', '1e3', '0x10'])(
    'refuses %s with the page file error for a number above 0',
    (grossWeight) => {
      const result = grossWeightPage.validate(
        submitted({ action: 'continue', grossWeight })
      )

      expect(result.errors.grossWeight.text).toBe(
        errors.grossWeight.notPositive
      )
    }
  )

  it('stores a weight above 0', () => {
    const data = {}
    const ctx = submitted({ action: 'continue', grossWeight: ' 12.5 ' }, data)

    const result = grossWeightPage.validate(ctx)
    grossWeightPage.process(ctx, result.value)

    expect(data.grossWeight).toBe('12.5')
  })

  it('stores nothing refused and returns to the overview on save and return with no weight', () => {
    const overviewLinkText = pageLinksOf('consignment-gross-weight').find(
      ({ goto }) => goto === 'notification-hub'
    ).text
    const ctx = withLinkAddresses(
      submitted({ action: 'hub', grossWeight: '' }),
      { [overviewLinkText]: '/elsewhere/overview' }
    )

    const result = grossWeightPage.validate(ctx)

    expect(result.ok).toBe(true)
    expect(grossWeightPage.process(ctx, result.value)).toEqual({
      redirect: '/elsewhere/overview'
    })
  })

  it('offers the stored weight again', () => {
    const model = {}

    grossWeightPage.get(submitted({}, { grossWeight: '40' }), model)

    expect(model.grossWeight).toBe('40')
  })
})
