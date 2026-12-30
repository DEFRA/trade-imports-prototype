import { describe, expect, it } from 'vitest'

const {
  ADDRESS_FIELDS,
  kebabCased,
  missingRequiredFieldErrors
} = require('./address-fields')

const words = Object.fromEntries(
  ADDRESS_FIELDS.map((field) => [field, `Enter ${field}`])
)

const complete = {
  name: 'Paws Rescue',
  addressLine1: '1 High Street',
  addressLine2: '',
  townOrCity: 'Leeds',
  county: '',
  postcode: 'LS1 1AA',
  email: 'paws@example.com',
  phone: '01132 000000'
}

const errorsFor = (posted) =>
  missingRequiredFieldErrors({
    fields: ADDRESS_FIELDS,
    posted,
    words,
    errorOf: (field, text) => [kebabCased(field), { text }]
  })

describe('the missing required address fields', () => {
  it('gives the error for a required field left empty', () => {
    expect(errorsFor({ ...complete, postcode: '' })).toEqual({
      postcode: { text: 'Enter postcode' }
    })
  })

  it('gives no error for an empty address line 2 or county', () => {
    expect(errorsFor({ ...complete, addressLine2: '', county: '' })).toEqual({})
  })

  it('names a field in kebab case, digits included', () => {
    expect(kebabCased('addressLine1')).toBe('address-line-1')
  })
})
