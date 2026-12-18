import { describe, expect, it } from 'vitest'

const realData = require('../converted-heroku/real-data')
const { readHerokuOnlyData } = require('../converted-heroku/heroku-only-data')
const {
  manualFieldsOf,
  parseAddressLines,
  searchOptions
} = require('./address-search')

describe('parsing address lines into the manual fields', () => {
  it('takes the street, town and UK postcode from three lines', () => {
    expect(
      parseAddressLines(['1 High Street', 'Leeds', 'LS1 1AA'])
    ).toStrictEqual({
      addressLine1: '1 High Street',
      addressLine2: '',
      townOrCity: 'Leeds',
      county: '',
      postcode: 'LS1 1AA'
    })
  })

  it('splits a last line holding a town and a postcode', () => {
    expect(
      parseAddressLines(['15 Union Street', 'Aberdeen, AB11 5BN'])
    ).toMatchObject({
      addressLine1: '15 Union Street',
      addressLine2: '',
      townOrCity: 'Aberdeen',
      postcode: 'AB11 5BN'
    })
  })

  it('keeps the lines between the first and the town in address line 2', () => {
    expect(
      parseAddressLines([
        'Urban Farm',
        'Depot road',
        'Kirkby, Liverpool',
        'L33 3AR'
      ])
    ).toMatchObject({
      addressLine1: 'Urban Farm',
      addressLine2: 'Depot road',
      townOrCity: 'Liverpool',
      postcode: 'L33 3AR'
    })
  })

  it('puts a last line that is no UK postcode and has no comma in address line 2 with no town', () => {
    expect(parseAddressLines(['5 Rue Haute', 'Bern', '30055'])).toStrictEqual({
      addressLine1: '5 Rue Haute',
      addressLine2: 'Bern, 30055',
      townOrCity: '',
      county: '',
      postcode: ''
    })
  })
})

describe('the manual fields of an address record', () => {
  it('gives a UK record with no contact details its placeholder email and phone', () => {
    expect(
      manualFieldsOf({
        name: 'Hill Farm Ltd',
        addressLines: ['1 High Street', 'Leeds', 'LS1 1AA'],
        country: 'United Kingdom'
      })
    ).toMatchObject({
      nameOrOrganisation: 'Hill Farm Ltd',
      email: 'info@hillfarmltd.co.uk',
      phone: '+44 100 200 3000'
    })
  })

  it('gives a record in another country the placeholder email and phone prefix of that country', () => {
    expect(
      manualFieldsOf(
        {
          name: 'Alpine Agri GmbH',
          addressLines: ['130 Castle Street', 'Vienna, 1010'],
          country: 'Austria'
        },
        { phoneIndex: 309 }
      )
    ).toMatchObject({
      email: 'info@alpineagrigmbh.eu',
      phone: '+43 409 509 3309'
    })
  })

  it('keeps the email and phone a record has', () => {
    expect(
      manualFieldsOf({
        name: 'Hill Farm',
        addressLines: ['1 High Street', 'Leeds', 'LS1 1AA'],
        country: 'United Kingdom',
        email: 'hill@example.com',
        telephone: '01132 000000'
      })
    ).toMatchObject({ email: 'hill@example.com', phone: '01132 000000' })
  })
})

describe('the address search options', () => {
  const options = searchOptions()
  const { countries } = readHerokuOnlyData('address-search-addresses')

  it('lists every snapshot party and contact address in the United Kingdom or the EU', () => {
    const sourced = [
      ...realData.parties(),
      ...readHerokuOnlyData('contact-addresses')
    ]
    const sourcedIds = new Set(sourced.map(({ id }) => id))
    const expectedIds = sourced
      .filter(({ country }) => countries.includes(country))
      .map(({ id }) => id)

    expect(
      options
        .map(({ id }) => id)
        .filter((id) => sourcedIds.has(id))
        .sort()
    ).toEqual([...expectedIds].sort())
  })

  it('leaves out an address outside the United Kingdom and the EU', () => {
    const outside = realData
      .parties()
      .filter(({ country }) => !countries.includes(country))
    const optionIds = options.map(({ id }) => id)

    expect(outside.length).toBeGreaterThan(0)
    outside.forEach(({ id }) => expect(optionIds).not.toContain(id))
  })

  it('lists Heroku own addresses, each id once, sorted by label', () => {
    const ids = options.map(({ id }) => id)
    const labels = options.map(({ label }) => label)

    expect(ids).toContain('acorn-farm-kirkby')
    expect(new Set(ids).size).toBe(ids.length)
    expect(labels).toStrictEqual(
      [...labels].sort((left, right) => left.localeCompare(right))
    )
  })

  it('gives each option a label of its name, lines and country, and its parsed manual fields', () => {
    expect(options.find(({ id }) => id === 'acorn-farm-kirkby')).toMatchObject({
      label:
        'Acorn Farm, Urban Farm, Acorn Venture, Depot road, Kirkby, Liverpool, L33 3AR, United Kingdom',
      manual: {
        nameOrOrganisation: 'Acorn Farm',
        addressLine1: 'Urban Farm, Acorn Venture',
        addressLine2: 'Depot road',
        townOrCity: 'Liverpool',
        postcode: 'L33 3AR'
      }
    })
  })
})
