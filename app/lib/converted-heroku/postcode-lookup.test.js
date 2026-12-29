import { describe, expect, it } from 'vitest'

const { postcodeLookupPage } = require('./postcode-lookup')

const text = { missingError: 'Missing words', invalidError: 'Invalid words' }

const modelAfterGet = async (query) => {
  const model = { content: { text } }
  await postcodeLookupPage.get({ req: { query } }, model)
  return model
}

describe('the postcode lookup page', () => {
  it('adds nothing to the model before a postcode is submitted', async () => {
    expect(await modelAfterGet({})).toEqual({ content: { text } })
  })

  it('shows the missing words for an empty postcode, keeping what was typed', async () => {
    expect(await modelAfterGet({ postcode: '  ' })).toMatchObject({
      error: 'Missing words',
      postcodeInput: '  ',
      lookup: { status: 'missing' }
    })
  })

  it('shows the invalid words for a part postcode, keeping what was typed', async () => {
    expect(await modelAfterGet({ postcode: 'BB4' })).toMatchObject({
      error: 'Invalid words',
      postcodeInput: 'BB4',
      lookup: { status: 'invalid', input: 'BB4' }
    })
  })

  it('gives the committed addresses for a full postcode, with no error', async () => {
    const model = await modelAfterGet({ postcode: 'bb4 4af' })

    expect(model.error).toBeUndefined()
    expect(model.lookup).toEqual({
      status: 'found',
      postcode: 'BB4 4AF',
      addresses: [
        '14 HOLME VALE, ROSSENDALE',
        'THE BUNGALOW HOLME VALE, HELMSHORE, ROSSENDALE, LANCASHIRE'
      ]
    })
  })
})
