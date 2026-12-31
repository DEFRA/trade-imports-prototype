import { describe, expect, it } from 'vitest'

const { borrowSampleStates } = require('./frozen-copies')

const journeyOf = (pages) => ({
  pages,
  byId: new Map(pages.map((page) => [page.id, page]))
})

const businessState = { id: 'business', data: { kind: 'business' } }
const individualState = { id: 'individual', data: { kind: 'individual' } }

describe('the sample states of a frozen page', () => {
  it('take a state the live page added after the handoff', () => {
    const frozen = journeyOf([
      { id: 'review', preview: { variants: [businessState] } }
    ])
    const live = journeyOf([
      { id: 'review', preview: { variants: [businessState, individualState] } }
    ])

    borrowSampleStates(frozen, live)

    expect(frozen.byId.get('review').preview.variants).toEqual([
      businessState,
      individualState
    ])
  })

  it("keep the frozen page's own answers for a state both have", () => {
    const frozenBusiness = { id: 'business', data: { kind: 'sole trader' } }
    const frozen = journeyOf([
      { id: 'review', preview: { variants: [frozenBusiness] } }
    ])
    const live = journeyOf([
      { id: 'review', preview: { variants: [businessState] } }
    ])

    borrowSampleStates(frozen, live)

    expect(frozen.byId.get('review').preview.variants).toEqual([frozenBusiness])
  })

  it("keep a flat preview's answers as the page's data", () => {
    const frozen = journeyOf([{ id: 'review', preview: { kind: 'business' } }])
    const live = journeyOf([
      { id: 'review', preview: { variants: [individualState] } }
    ])

    borrowSampleStates(frozen, live)

    expect(frozen.byId.get('review').preview).toEqual({
      data: { kind: 'business' },
      variants: [individualState]
    })
  })

  it('stay as they are when the live page has no states', () => {
    const frozen = journeyOf([{ id: 'review', preview: { kind: 'business' } }])
    const live = journeyOf([{ id: 'review' }])

    borrowSampleStates(frozen, live)

    expect(frozen.byId.get('review').preview).toEqual({ kind: 'business' })
  })
})
