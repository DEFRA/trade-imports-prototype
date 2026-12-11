import { describe, expect, it } from 'vitest'
import { validatePage } from './validation'

function formPage(fields) {
  return { type: 'form', content: { fields } }
}

const postcodeField = {
  name: 'postcode',
  key: 'postcode',
  label: 'Postcode',
  autocomplete: 'postal-code',
  errors: { required: 'Enter a postcode', format: 'Enter a UK postcode' }
}

const emailField = {
  name: 'email',
  key: 'email',
  label: 'Email address',
  type: 'email',
  errors: { required: 'Enter an email', format: 'Enter a valid email' }
}

describe('form validation', () => {
  describe('a postcode field with a format error', () => {
    it('refuses a postcode that is not a UK postcode with that error', () => {
      const result = validatePage(formPage([postcodeField]), {
        postcode: '90210'
      })

      expect(result.ok).toBe(false)
      expect(result.errors).toEqual([
        { field: 'postcode', message: 'Enter a UK postcode' }
      ])
    })

    it('stores a good postcode in capitals with one space', () => {
      const result = validatePage(formPage([postcodeField]), {
        postcode: 'sw1a1aa'
      })

      expect(result).toEqual({ ok: true, value: { postcode: 'SW1A 1AA' } })
    })
  })

  describe('an email field with a format error', () => {
    it('refuses a malformed address with that error', () => {
      const result = validatePage(formPage([emailField]), {
        email: 'not-an-email'
      })

      expect(result.errors).toEqual([
        { field: 'email', message: 'Enter a valid email' }
      ])
    })

    it('stores a well formed address', () => {
      const result = validatePage(formPage([emailField]), {
        email: 'name@example.com'
      })

      expect(result).toEqual({
        ok: true,
        value: { email: 'name@example.com' }
      })
    })
  })
})
