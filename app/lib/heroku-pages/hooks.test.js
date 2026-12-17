import { describe, expect, it } from 'vitest'
const {
  readHerokuPagesVersions
} = require('../../../test-support/content-folder')
const hooks = require('./hooks')

const text = { missingError: 'Missing words', invalidError: 'Invalid words' }

const modelAfterGet = async (query) => {
  const model = { content: { text } }
  await hooks['postcode-lookup'].get({ req: { query } }, model)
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

describe('the index of versions page', () => {
  it('adds the versions, grouped by section, and what each includes', () => {
    const model = {}

    hooks.index.get({}, model)

    const versionsFile = readHerokuPagesVersions()
    expect(model.sections.map(({ heading }) => heading)).toEqual(
      versionsFile.sections.map(({ heading }) => heading)
    )
    expect(model.contents.map(({ title }) => title)).toEqual(
      versionsFile.contents.map(({ title }) => title)
    )
  })
})
