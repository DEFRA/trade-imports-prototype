import { describe, expect, it } from 'vitest'

const { parseCopyAction } = require('./address-sections')

describe('parsing a same-as action', () => {
  it.each([
    ['same-as-place-of-origin:consignor-or-exporter', 'place-of-origin'],
    ['same-as-consignee:importer', 'consignee'],
    ['same-as-consignee:place-of-destination', 'consignee']
  ])('reads %s as a copy from %s', (action, sourceSectionId) => {
    expect(parseCopyAction(action)).toEqual({
      sectionId: action.split(':')[1],
      sourceSectionId
    })
  })

  it.each([
    'same-as-importer:consignee',
    'same-as-cph:consignee',
    'same-as-consignee',
    'continue',
    ''
  ])('reads %j as no copy', (action) => {
    expect(parseCopyAction(action)).toBeUndefined()
  })
})
