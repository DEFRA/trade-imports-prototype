import { describe, expect, it } from 'vitest'
import { journeyContext } from '../../../test-support/converted-journey-context'

const {
  addressCategoryNamed,
  changeableUsesOfTypes,
  individualAddressTypeNamed
} = require('./address-categories')

const { pageWordsOf } = journeyContext('import-notification')

const offeredIndividualTypes = () =>
  pageWordsOf('address-book-add').individualTypeOptions.map(
    ({ value }) => value
  )

describe('the individual address types', () => {
  it('puts every individual address type in the category whose uses include it', () => {
    const addressTypes = offeredIndividualTypes().filter(
      (value) => !value.endsWith('-transporter')
    )

    for (const value of addressTypes) {
      const individualType = individualAddressTypeNamed(value)

      expect(individualType.addressType).toBe(value)
      expect(addressCategoryNamed(individualType.category).uses).toContain(
        value
      )
    }
  })

  it.each([
    ['commercial-transporter', 'commercial'],
    ['private-transporter', 'private']
  ])(
    'puts %s in the transporter category with the %s transporter type',
    (value, transporterType) => {
      expect(individualAddressTypeNamed(value)).toEqual({
        value,
        category: 'transporter',
        transporterType
      })
    }
  )

  it('names no individual address type for a value it does not offer', () => {
    expect(individualAddressTypeNamed('transporter')).toBeUndefined()
  })
})

describe('the uses an entry can change between', () => {
  it.each([
    [['consignor-or-exporter'], ['place-of-origin', 'consignor']],
    [
      ['importer', 'consignee'],
      ['place-of-destination', 'consignee', 'importer']
    ],
    [['branch-address'], []],
    [[], []]
  ])('for types %j are %j', (types, uses) => {
    expect(changeableUsesOfTypes(types)).toEqual(uses)
  })
})
