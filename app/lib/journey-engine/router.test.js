import { describe, expect, it } from 'vitest'

const { buildContext, buildModel, pagePreviewOverride } = require('./router')
const { loadJourney } = require('./loader')

describe('the preview data of a page', () => {
  it('is the data of a structured preview', () => {
    expect(
      pagePreviewOverride({
        label: 'Sample',
        data: { section: 'consignee' },
        variants: []
      })
    ).toEqual({ section: 'consignee' })
  })

  it('is empty for a structured preview with no data', () => {
    expect(pagePreviewOverride({ label: 'Sample' })).toEqual({})
  })

  it('is the preview itself when it is flat', () => {
    expect(pagePreviewOverride({ section: 'consignee' })).toEqual({
      section: 'consignee'
    })
  })
})

describe('the header home page in a page model', () => {
  const homePageOf = (journeyId) => {
    const journey = loadJourney(journeyId)
    const page = journey.byId.get(journey.start)
    const ctx = buildContext({ query: { preview: '1' } }, {}, journey, page)
    return buildModel(ctx).journey.header.homePage
  }

  it('is the journey start page when the header names no home page', () => {
    expect(homePageOf('germinal-products')).toBe('/germinal-products/dashboard')
  })

  it('is the page the header names as its home page', () => {
    expect(homePageOf('live-animals-research-round-1')).toBe(
      '/live-animals-research-round-1/dashboard'
    )
  })
})
