import { describe, expect, it } from 'vitest'

const { checkedPostcode, chosenFoundAddress } = require('./address-lookup-step')
const { isNorthernIrelandPostcode } = require('../postcode-lookup/postcode')

describe('checking a posted postcode', () => {
  const postcodeErrorOptions = {
    missingText: 'Enter a postcode',
    invalidText: 'Enter a real postcode',
    field: 'postcodeField',
    href: '#postcode-field'
  }

  it('gives a full postcode back formatted', () => {
    expect(checkedPostcode('bb44af', postcodeErrorOptions)).toEqual({
      postcode: 'BB4 4AF'
    })
  })

  it.each([
    ['', 'Enter a postcode'],
    ['BB4', 'Enter a real postcode']
  ])('refuses the postcode %j with its error on the field', (posted, text) => {
    expect(checkedPostcode(posted, postcodeErrorOptions)).toEqual({
      refusal: {
        step: 'postcode',
        postcode: posted,
        errors: { postcodeField: { text, href: '#postcode-field' } }
      }
    })
  })

  it('refuses a full postcode the page does not accept as invalid', () => {
    const { refusal } = checkedPostcode('BB4 4AF', {
      ...postcodeErrorOptions,
      acceptsPostcode: isNorthernIrelandPostcode
    })

    expect(refusal.errors.postcodeField.text).toBe('Enter a real postcode')
  })
})

describe('choosing a found address', () => {
  const found = {
    postcode: 'BB4 4AF',
    addresses: ['14 HOLME VALE, WATERFOOT, ROSSENDALE']
  }

  it('gives the fields of the address at the posted index', () => {
    expect(chosenFoundAddress(found, '0')).toEqual({
      addressLine1: '14 HOLME VALE',
      addressLine2: 'WATERFOOT',
      townOrCity: 'ROSSENDALE',
      county: '',
      postcode: 'BB4 4AF'
    })
  })

  it.each(['', '-1', '0.5', '1'])(
    'gives nothing for the posted index %j',
    (postedIndex) => {
      expect(chosenFoundAddress(found, postedIndex)).toBeUndefined()
    }
  )
})
