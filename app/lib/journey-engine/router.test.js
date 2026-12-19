import { describe, expect, it } from 'vitest'

const { pagePreviewOverride } = require('./router')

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
