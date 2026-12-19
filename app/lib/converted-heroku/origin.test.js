import { describe, expect, it } from 'vitest'

const { originPage, regionOfOriginCode } = require('./origin')
import { contextWith } from '../../../test-support/heroku-first-notification-context'

const codeMissingError = 'Enter the region of origin code (page file words)'

const countryError = 'Select a country (page file words)'

const words = { countryError, regionOfOrigin: { codeMissingError } }

describe('the origin of the import page', () => {
  it('shows the region code error from the page file when Yes is chosen with no code', () => {
    const outcome = originPage.validate(
      contextWith({
        words,
        body: { countryOfOrigin: 'France', regionOfOriginRequired: 'Yes' }
      })
    )

    expect(outcome).toMatchObject({
      ok: false,
      error: codeMissingError,
      errors: {
        regionOfOriginCodeSuffix: {
          text: codeMissingError,
          href: '#region-of-origin-code-suffix'
        }
      },
      values: { countryOfOrigin: 'France', regionOfOriginRequired: 'Yes' }
    })
  })

  it('refuses a country that is not one of the countries listed', () => {
    const outcome = originPage.validate(
      contextWith({
        words,
        body: { countryOfOrigin: 'constructor', regionOfOriginRequired: 'No' }
      })
    )

    expect(outcome.ok).toBe(false)
    expect(outcome.errors.countryOfOrigin).toEqual({
      text: countryError,
      href: '#country-of-origin'
    })
  })

  it('accepts No with no code', () => {
    const outcome = originPage.validate(
      contextWith({
        words,
        body: { countryOfOrigin: 'France', regionOfOriginRequired: 'No' }
      })
    )

    expect(outcome.ok).toBe(true)
  })

  it('stores the code joined from the country prefix and the upper-cased suffix', () => {
    const ctx = contextWith({
      words,
      body: {
        countryOfOrigin: 'France',
        regionOfOriginRequired: 'Yes',
        regionOfOriginCodeSuffix: ' a1 '
      }
    })

    originPage.process(ctx, originPage.validate(ctx).value)

    expect(ctx.data).toMatchObject({
      countryOfOrigin: 'France',
      regionOfOriginRequired: 'Yes',
      regionOfOriginCodeSuffix: 'A1',
      regionOfOriginCode: 'FR-A1'
    })
  })

  it('stores no code when No is chosen', () => {
    const ctx = contextWith({
      words,
      body: {
        countryOfOrigin: 'France',
        regionOfOriginRequired: 'No',
        regionOfOriginCodeSuffix: 'A1'
      },
      data: { regionOfOriginCode: 'FR-A1' }
    })

    originPage.process(ctx, originPage.validate(ctx).value)

    expect(ctx.data.regionOfOriginCode).toBeNull()
    expect(ctx.data.regionOfOriginCodeSuffix).toBeNull()
  })

  it('puts the prefix of the chosen country and the countries to search in the model', () => {
    const model = {}

    originPage.get(
      contextWith({
        words,
        data: { countryOfOrigin: 'Spain', internalReference: 'R1' }
      }),
      model
    )

    expect(model.regionOfOriginCodePrefix).toBe('ES')
    expect(model.answers.internalReference).toBe('R1')
    expect(JSON.parse(model.countriesJson)).toContainEqual({
      label: 'Spain',
      value: 'Spain',
      parent: null
    })
  })

  it('shows the answers typed in a refused post, not the stored ones', () => {
    const model = {
      values: { countryOfOrigin: 'Germany', regionOfOriginRequired: 'Yes' },
      errors: {
        regionOfOriginCodeSuffix: { text: 'Words', href: '#code' }
      }
    }

    originPage.get(
      contextWith({ words, data: { countryOfOrigin: 'Spain' } }),
      model
    )

    expect(model.answers.countryOfOrigin).toBe('Germany')
    expect(model.errorList).toEqual([{ text: 'Words', href: '#code' }])
  })
})

describe('the region of origin code', () => {
  it('has no prefix for a name the prefixes do not list, such as an object property', () => {
    expect(
      regionOfOriginCode({
        countryOfOrigin: 'constructor',
        regionOfOriginCodeSuffix: 'Z9'
      })
    ).toBe('Z9')
  })

  it('is the suffix alone for a country with no prefix', () => {
    expect(
      regionOfOriginCode({
        countryOfOrigin: 'Atlantis',
        regionOfOriginCodeSuffix: 'Z9'
      })
    ).toBe('Z9')
  })
})
