import { describe, expect, it, vi } from 'vitest'
import { journeyContext } from '../../../test-support/converted-journey-context'

const { reasonForImportPage } = require('./reason-for-import')

const signIn = journeyContext('sign-in-to-dashboard')
const root = journeyContext('heroku-first-notification')

const { reasons } = signIn.pageWordsOf('reason-for-import')

const unmarkedReason = 'Re-entry'

const markedReasons = reasons.filter(
  ({ forGerminalProducts }) => forGerminalProducts
)

const offeredItemsOf = (journey, data) => {
  const model = {}
  reasonForImportPage.get(
    journey.contextForPage('reason-for-import', { data }),
    model
  )
  return model.reasonItems
}

const offeredValuesOf = (journey, data) =>
  offeredItemsOf(journey, data).map(({ value }) => value)

describe('the import reasons offered', () => {
  it('are only the marked reasons for germinal products', () => {
    expect(offeredValuesOf(signIn, { germinalProductsOnly: true })).toEqual(
      markedReasons.map(({ value }) => value)
    )
  })

  it('give the germinal hint of a marked reason for germinal products', () => {
    const items = offeredItemsOf(signIn, { germinalProductsOnly: true })

    expect(items.map(({ hint }) => hint.text)).toEqual(
      markedReasons.map(({ germinalHint }) => germinalHint)
    )
  })

  it('are every reason of the page file for any other consignment', () => {
    expect(offeredValuesOf(signIn, { germinalProductsOnly: false })).toEqual(
      reasons.map(({ value }) => value)
    )
  })

  it('are every reason of the root journey, which has no germinal products', () => {
    const rootReasons = root.pageWordsOf('reason-for-import').reasons

    expect(offeredValuesOf(root, { germinalProductsOnly: false })).toEqual(
      rootReasons.map(({ value }) => value)
    )
  })

  it('refuse an unmarked reason for germinal products with the page file error', () => {
    vi.spyOn(console, 'warn').mockImplementation(() => {})
    const ctx = signIn.contextForPage('reason-for-import', {
      body: { action: 'continue', importReason: unmarkedReason },
      data: { germinalProductsOnly: true }
    })

    const outcome = reasonForImportPage.validate(ctx)

    expect(outcome.errors.importReason.text).toBe(
      signIn.pageWordsOf('reason-for-import').errors.importReason
    )
  })

  it('accept the same reason for any other consignment', () => {
    const ctx = signIn.contextForPage('reason-for-import', {
      body: { action: 'continue', importReason: unmarkedReason },
      data: { germinalProductsOnly: false }
    })

    expect(reasonForImportPage.validate(ctx).ok).toBe(true)
  })
})
