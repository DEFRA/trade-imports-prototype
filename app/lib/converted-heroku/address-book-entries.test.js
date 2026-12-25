import { describe, expect, it } from 'vitest'
import {
  MERGEABLE_PAIR_IDS,
  journeyContext,
  mergeablePairSession
} from '../../../test-support/converted-journey-context'

const realData = require('./real-data')
const {
  addTypeByChoice,
  addressBookEntries,
  addressLinesOf,
  addEntry,
  changeEntry,
  deleteEntry,
  findViewableAddress,
  listedEntries,
  successMessageOf
} = require('./address-book-entries')

const words = journeyContext('sign-in-to-dashboard').pageWordsOf('address-book')

const manualAddress = {
  nameOrOrganisation: 'Hill Farm',
  addressLine1: '1 High Street',
  addressLine2: '',
  townOrCity: 'Leeds',
  county: '',
  postcode: 'LS1 1AA',
  country: 'United Kingdom',
  email: 'hill@example.com',
  phone: '01132 000000'
}

const addedRecord = {
  id: 'added-1',
  name: 'Hill Farm',
  types: ['consignee'],
  addressLines: ['1 High Street', 'Leeds', 'LS1 1AA'],
  country: 'United Kingdom',
  details: manualAddress
}

describe('the address book entries', () => {
  it('gives every base entry its own id', () => {
    const ids = addressBookEntries({}, words).map(({ id }) => id)

    expect(new Set(ids).size).toBe(ids.length)
  })

  it('labels a snapshot party with the labels of its roles', () => {
    const [party] = realData.parties()
    const entry = addressBookEntries({}, words).find(
      ({ id }) => id === party.id
    )

    expect(entry.typeLabel).toBe(
      party.types.map((type) => words.addressTypeLabels[type]).join(', ')
    )
  })

  it('keeps the committed id of a branch template', () => {
    const ids = addressBookEntries({}, words).map(({ id }) => id)

    expect(ids).toContain('prototype-1')
  })

  it('lists an added entry first', () => {
    const data = {}
    addEntry(data, addedRecord)

    expect(addressBookEntries(data, words)[0].id).toBe('added-1')
  })

  it('leaves a deleted base entry out', () => {
    const [{ id }] = addressBookEntries({}, words)
    const data = {}
    deleteEntry(data, id)

    expect(
      addressBookEntries(data, words).map((entry) => entry.id)
    ).not.toContain(id)
  })

  it('shows the update of a changed base entry', () => {
    const [{ id }] = addressBookEntries({}, words)
    const data = {}
    changeEntry(data, id, manualAddress)

    expect(addressBookEntries(data, words)[0]).toMatchObject({
      id,
      name: 'Hill Farm',
      country: 'United Kingdom'
    })
  })

  it('changes an added entry in place and keeps its types', () => {
    const data = {}
    addEntry(data, addedRecord)
    changeEntry(data, 'added-1', {
      ...manualAddress,
      nameOrOrganisation: 'New'
    })

    expect(data.addressBookAddedAddresses).toEqual([
      expect.objectContaining({
        id: 'added-1',
        name: 'New',
        types: ['consignee']
      })
    ])
  })

  it('changes an added entry its types and their type label together', () => {
    const data = {}
    addEntry(data, { ...addedRecord, typeLabel: 'Consignee' })
    changeEntry(data, 'added-1', manualAddress, {
      types: ['importer'],
      typeLabel: 'Importer'
    })

    expect(addressBookEntries(data, words)[0]).toMatchObject({
      id: 'added-1',
      types: ['importer'],
      typeLabel: 'Importer'
    })
  })

  it('finds a transporter added in the notification as viewable but not an entry', () => {
    const data = {
      addedTransporters: [
        {
          id: 'added-transporter-1',
          name: 'Jo Haulier',
          address: '1 High Street, Leeds, LS1 1AA, United Kingdom',
          type: 'Private'
        }
      ]
    }

    const found = findViewableAddress(data, words, 'added-transporter-1')

    expect(found.isEntry).toBe(false)
    expect(found.entry.name).toBe('Jo Haulier')
  })

  it('finds nothing for an unknown id', () => {
    expect(findViewableAddress({}, words, 'no-such-address')).toBeUndefined()
  })
})

describe('the address book list', () => {
  const entries = () => addressBookEntries({}, words)
  const options = { basePath: '/book', words }
  const PAGE_SIZE = 8

  it(`shows the first ${PAGE_SIZE} entries with the results range and the page links`, () => {
    const { rows, resultsText, pagination } = listedEntries(
      entries(),
      {},
      options
    )

    expect(rows.map(({ id }) => id)).toEqual(
      entries()
        .slice(0, PAGE_SIZE)
        .map(({ id }) => id)
    )
    expect(resultsText).toBe(`Showing 1-${PAGE_SIZE} of ${entries().length}`)
    expect(pagination.next.href).toBe('/book?page=2')
    expect(pagination.previous).toBeNull()
  })

  it('keeps only the entries of the chosen type', () => {
    const { rows } = listedEntries(entries(), { type: 'transporter' }, options)

    expect(rows.length).toBeGreaterThan(0)
    expect(rows.every(({ types }) => types.includes('transporter'))).toBe(true)
  })

  it('keeps only the entries matching the search text', () => {
    const all = entries()
    const { name } = all
      .slice(PAGE_SIZE)
      .find(
        (entry) =>
          all.filter(({ searchText }) =>
            searchText.includes(entry.name.toLowerCase())
          ).length === 1
      )
    const { rows } = listedEntries(all, { search: name.toUpperCase() }, options)

    expect(rows.map((entry) => entry.name)).toEqual([name])
    expect(
      rows.every(({ searchText }) => searchText.includes(name.toLowerCase()))
    ).toBe(true)
  })

  it('carries the extra query, the search and the type on every page address', () => {
    const listed = Array.from({ length: 9 }, (unused, index) => ({
      id: `entry-${index}`,
      types: ['consignor'],
      searchText: 'farm a'
    }))
    const { pagination } = listedEntries(
      listed,
      { search: 'farm', type: 'consignor' },
      { ...options, extraQuery: { category: 'x' } }
    )
    const pageAddresses = [
      pagination.next.href,
      ...pagination.items.map(({ href }) => href)
    ]

    expect(pageAddresses.length).toBeGreaterThan(1)
    pageAddresses.forEach((href) => {
      const query = new URL(href, 'http://localhost').searchParams
      expect(query.get('category')).toBe('x')
      expect(query.get('search')).toBe('farm')
      expect(query.get('type')).toBe('consignor')
    })
  })

  it('says there are no results when nothing matches', () => {
    const { rows, resultsText } = listedEntries(
      entries(),
      { search: 'no entry holds this text' },
      options
    )

    expect(rows).toEqual([])
    expect(resultsText).toBe(words.noResults)
  })
})

describe('the success messages', () => {
  it('shows an added name as given', () => {
    expect(successMessageOf(words, { kind: 'added', name: ' ACME Ltd ' })).toBe(
      'ACME Ltd address added to your address book.'
    )
  })

  it.each([
    ['updated', 'Acme ltd address updated.'],
    ['deleted', 'Acme ltd address deleted.']
  ])(
    'shows a %s name with the first letter upper case and the rest lower case',
    (kind, message) => {
      expect(successMessageOf(words, { kind, name: 'ACME LTD' })).toBe(message)
    }
  )

  it('gives the words for no name', () => {
    expect(successMessageOf(words, { kind: 'deleted', name: ' ' })).toBe(
      words.banner.deletedWithoutName
    )
  })
})

describe('the lines of a manual address', () => {
  const address = {
    addressLine1: '14 Holme Vale',
    addressLine2: 'Waterfoot',
    townOrCity: 'Rossendale',
    county: 'Lancashire',
    postcode: 'BB4 4AF'
  }

  it('gives the town, county and postcode a line each', () => {
    expect(addressLinesOf(address)).toEqual([
      '14 Holme Vale',
      'Waterfoot',
      'Rossendale',
      'Lancashire',
      'BB4 4AF'
    ])
  })

  it('joins the town, county and postcode into one line, leaving out empty fields', () => {
    expect(
      addressLinesOf(
        { ...address, addressLine2: '', county: '' },
        { placeOnOneLine: true }
      )
    ).toEqual(['14 Holme Vale', 'Rossendale, BB4 4AF'])
  })
})

describe('the address book with the address types design', () => {
  const mergedOf = (entries) =>
    entries.find(({ id }) => id === MERGEABLE_PAIR_IDS[0])

  it('lists one entry for a category of the same name, address and country, with each type as its use and the first id', () => {
    const entries = addressBookEntries(mergeablePairSession(), words, {
      mergesAddressTypes: true
    })

    expect(mergedOf(entries).types).toEqual(['place-of-origin', 'consignor'])
    expect(entries.map(({ id }) => id)).not.toContain(MERGEABLE_PAIR_IDS[1])
  })

  it('lists an entry given no types by choice with each type as its use and the type label of those uses', () => {
    const data = {
      addressBookAddedAddresses: [
        {
          ...addedRecord,
          id: 'added-consignor-or-exporter',
          types: ['consignor-or-exporter'],
          typeLabel: 'Consignor or exporter'
        }
      ]
    }

    const entry = addressBookEntries(data, words, {
      mergesAddressTypes: true
    }).find(({ id }) => id === 'added-consignor-or-exporter')

    expect(entry.types).toEqual(['consignor'])
    expect(entry.typeLabel).toBe(words.addressTypeLabels.consignor)
  })

  it('lists each record as its own entry without the design', () => {
    const entries = addressBookEntries(mergeablePairSession(), words)

    expect(
      entries.filter(({ id }) => MERGEABLE_PAIR_IDS.includes(id))
    ).toHaveLength(2)
  })

  it('adds the types the session gave the entry by choosing it', () => {
    const data = mergeablePairSession()
    addTypeByChoice(data, MERGEABLE_PAIR_IDS[0], 'consignee')

    const entries = addressBookEntries(data, words, {
      mergesAddressTypes: true
    })

    expect(mergedOf(entries).types).toEqual([
      'place-of-origin',
      'consignor',
      'consignee'
    ])
  })

  it('finds the merged entry with all its types', () => {
    const { entry, isEntry } = findViewableAddress(
      mergeablePairSession(),
      words,
      MERGEABLE_PAIR_IDS[0],
      { mergesAddressTypes: true }
    )

    expect(isEntry).toBe(true)
    expect(entry.types).toEqual(['place-of-origin', 'consignor'])
  })

  it("lists the group's other record with its own type once the merged entry is deleted", () => {
    const data = mergeablePairSession()
    deleteEntry(data, MERGEABLE_PAIR_IDS[0])

    const entries = addressBookEntries(data, words, {
      mergesAddressTypes: true
    })

    expect(
      entries.find(({ id }) => id === MERGEABLE_PAIR_IDS[1]).types
    ).toEqual(['consignor'])
  })
})

describe('the page of entries with a page size', () => {
  it('holds as many entries as the page size and reads the single result words for one', () => {
    const entries = addressBookEntries({}, words)
    const listWords = {
      results: { one: 'One of {total}', other: '{from} to {to} of {total}' },
      noResults: 'None',
      previous: 'Previous',
      next: 'Next'
    }

    const page = listedEntries(
      entries,
      {},
      {
        basePath: '/book',
        words: listWords,
        pageSize: 10
      }
    )
    const single = listedEntries(
      entries.slice(0, 1),
      {},
      {
        basePath: '/book',
        words: listWords
      }
    )

    expect(page.rows).toHaveLength(Math.min(10, entries.length))
    expect(page.resultsText).toBe(
      `1 to ${page.rows.length} of ${entries.length}`
    )
    expect(single.resultsText).toBe('One of 1')
  })
})
