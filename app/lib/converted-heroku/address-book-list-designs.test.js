import { describe, expect, it } from 'vitest'
import {
  journeyContext,
  manyAddressesOfTypeSession,
  mergeablePairSession,
  snapshotCommercialTransporter
} from '../../../test-support/converted-journey-context'

const { addressBookEntries } = require('./address-book-entries')
const { addressBookListOf } = require('./address-book-list-designs')
const realData = require('./real-data')

const { pageAddressOf, pageWordsOf } = journeyContext('import-notification')

const words = pageWordsOf('address-book')
const listWords = words.listDesign
const basePath = pageAddressOf('address-book')

const typeNameOf = (typeId) =>
  listWords.typeOrder.find(({ id }) => id === typeId).text

const listOf = (design, query = {}, data = {}, pageWords = words) =>
  addressBookListOf(addressBookEntries(data, pageWords), {
    design,
    query,
    basePath,
    words: pageWords
  })

const allRowsOf = (design, query = {}, data = {}) => {
  const first = listOf(design, query, data)
  const pageCount = first.pagination.items?.length ?? 1
  return Array.from(
    { length: pageCount },
    (_, index) =>
      listOf(design, { ...query, page: String(index + 1) }, data).rows
  ).flat()
}

const secondPageQueryOf = (list) =>
  new URL(
    list.pagination.items.find(({ number }) => number === '2').href,
    'http://localhost'
  ).searchParams

const addedTransporter = ({ id, name, typeLabel, approvalNumber = '' }) => ({
  id,
  name,
  types: ['transporter'],
  typeLabel,
  approvalNumber,
  addressLines: ['2 Glen Road', 'Perth'],
  country: 'United Kingdom'
})

describe('the address book without tabs', () => {
  it('lists one row for each name, address and country, with its type names in the page order', () => {
    const rows = allRowsOf('combined', {}, mergeablePairSession())
    const hillside = rows.filter(({ name }) => name === 'Hillside Farm')

    expect(hillside).toHaveLength(1)
    expect(hillside[0].typeNames).toEqual([
      typeNameOf('place-of-origin'),
      typeNameOf('consignor')
    ])
  })

  it("names a transporter by its kind and gives the approval number text the page's words set", () => {
    const numbered = snapshotCommercialTransporter()
    const unnumbered = addedTransporter({
      id: 'added-commercial-transporter',
      name: 'Glen Haulage',
      typeLabel: 'Commercial'
    })
    const privateTransporter = realData
      .transporters()
      .find(({ type }) => type === 'Private')
    const rows = allRowsOf(
      'combined',
      {},
      { addressBookAddedAddresses: [unnumbered] }
    )
    const rowOf = ({ id }) => rows.find((row) => row.id === id)
    const addresses = rows.filter(({ isTransporter }) => !isTransporter)

    expect(numbered.approvalNumber).not.toBe('')
    expect(rowOf(numbered)).toMatchObject({
      typeNames: [typeNameOf('commercial-transporter')],
      approvalNumberText: numbered.approvalNumber
    })
    expect(rowOf(unnumbered)).toMatchObject({
      typeNames: [typeNameOf('commercial-transporter')],
      approvalNumberText: listWords.approvalNotProvided
    })
    expect(rowOf(privateTransporter)).toMatchObject({
      typeNames: [typeNameOf('private-transporter')],
      approvalNumberText: listWords.approvalNotApplicable
    })
    expect(addresses.length).toBeGreaterThan(0)
    for (const row of addresses) {
      expect(row.approvalNumberText).toBe(listWords.approvalNotApplicable)
    }
  })

  it('shows the approval number and the commercial type name of a transporter whose type is written in lower case', () => {
    const lowerCase = addedTransporter({
      id: 'added-lower-case-commercial',
      name: 'Loch Freight',
      typeLabel: 'commercial',
      approvalNumber: 'UK/LOCH/1'
    })

    const row = allRowsOf(
      'combined',
      {},
      { addressBookAddedAddresses: [lowerCase] }
    ).find(({ id }) => id === lowerCase.id)

    expect(row).toMatchObject({
      typeNames: [typeNameOf('commercial-transporter')],
      approvalNumberText: 'UK/LOCH/1'
    })
  })

  it('leaves out an address that is only a contact address', () => {
    const rows = allRowsOf('combined')

    expect(rows.every(({ typeNames }) => typeNames.length > 0)).toBe(true)
    expect(
      rows.some(({ types }) => types.length === 1 && types[0] === 'contact')
    ).toBe(false)
  })

  it('shows 10 rows a page, with page links that keep the search and the type', () => {
    const list = listOf(
      'combined',
      { type: typeNameOf('consignor'), search: 'meadow' },
      manyAddressesOfTypeSession('consignor-or-exporter', 11)
    )
    const secondPageQuery = secondPageQueryOf(list)

    expect(list.rows).toHaveLength(10)
    expect(secondPageQuery.get('type')).toBe(typeNameOf('consignor'))
    expect(secondPageQuery.get('search')).toBe('meadow')
  })

  it('leaves the next page link to GOV.UK Frontend’s own words', () => {
    const list = listOf(
      'combined',
      {},
      manyAddressesOfTypeSession('consignor-or-exporter', 11)
    )

    expect(list.pagination.next).toEqual({
      href: list.pagination.items[1].href,
      text: undefined
    })
  })

  it.each([
    ['combined', {}],
    ['transporters-tab', { tab: 'transporters' }]
  ])(
    'offers only the types in use in the %s list %j, in the page order, and ignores an unknown type',
    (design, tabQuery) => {
      const list = listOf(design, { ...tabQuery, type: 'Unknown' })
      const offered = list.typeItems.slice(1).map(({ value }) => value)
      const typeNamesInUse = new Set(
        allRowsOf(design, tabQuery).flatMap(({ typeNames }) => typeNames)
      )
      const orderedNames = listWords.typeOrder.map(({ text }) => text)

      expect(list.typeItems[0]).toMatchObject({ value: '', selected: true })
      expect(new Set(offered)).toEqual(typeNamesInUse)
      expect(offered).toEqual(
        orderedNames.filter((name) => offered.includes(name))
      )
      expect(list.hasFilters).toBe(false)
    }
  )

  it('offers each type by its name in the page words, as both its value and its text', () => {
    const list = listOf('combined')

    expect(list.typeItems).toContainEqual({
      value: typeNameOf('consignor'),
      text: typeNameOf('consignor'),
      selected: false
    })
  })

  it('lists only rows of the type named in the query', () => {
    const rows = allRowsOf('combined', { type: typeNameOf('consignor') })

    expect(rows.length).toBeGreaterThan(0)
    expect(
      rows.every(({ typeNames }) => typeNames.includes(typeNameOf('consignor')))
    ).toBe(true)
  })

  it('keeps a type in its place in the order and filters by its new name when its shown name changes', () => {
    const renamedWords = structuredClone(words)
    renamedWords.listDesign.typeOrder.find(
      ({ id }) => id === 'consignor'
    ).text = 'Exporter or consignor'
    const data = mergeablePairSession()

    const list = listOf(
      'combined',
      { type: 'Exporter or consignor' },
      data,
      renamedWords
    )
    const hillside = list.rows.find(({ name }) => name === 'Hillside Farm')

    expect(hillside.typeNames).toEqual([
      typeNameOf('place-of-origin'),
      'Exporter or consignor'
    ])
    expect(list.typeItems.find(({ selected }) => selected)).toMatchObject({
      value: 'Exporter or consignor',
      text: 'Exporter or consignor'
    })
    expect(list.hasFilters).toBe(true)
  })
})

describe('the address book with a transporters tab', () => {
  it('lists addresses on the Addresses tab with no approval number column', () => {
    const list = listOf('transporters-tab')

    expect(list.currentTab).toBe('addresses')
    expect(list.showsApprovalNumber).toBe(false)
    expect(list.rows.every(({ isTransporter }) => !isTransporter)).toBe(true)
    expect(list.tabs.map(({ label }) => label)).toEqual([
      listWords.tabs.addresses.label,
      listWords.tabs.transporters.label
    ])
  })

  it('lists transporters with their approval number on the Transporters tab', () => {
    const list = listOf('transporters-tab', { tab: 'transporters' })

    expect(list.showsApprovalNumber).toBe(true)
    expect(list.rows.length).toBeGreaterThan(0)
    expect(list.rows.every(({ isTransporter }) => isTransporter)).toBe(true)
    expect(list.clearHref).toBe(`${basePath}?tab=transporters`)
    expect(list.tabQuery).toEqual({ tab: 'transporters' })
  })

  it('keeps the Transporters tab and the type on its page links', () => {
    const list = listOf(
      'transporters-tab',
      { tab: 'transporters', type: typeNameOf('private-transporter') },
      manyAddressesOfTypeSession('transporter', 11, { typeLabel: 'Private' })
    )
    const secondPageQuery = secondPageQueryOf(list)

    expect(secondPageQuery.get('tab')).toBe('transporters')
    expect(secondPageQuery.get('type')).toBe(typeNameOf('private-transporter'))
  })

  it("counts each tab's matches while a search is active", () => {
    const search = 'zephyrine'
    const data = {
      addressBookAddedAddresses: [
        ...manyAddressesOfTypeSession(
          'consignee',
          2
        ).addressBookAddedAddresses.map((address) => ({
          ...address,
          name: `Zephyrine ${address.name}`
        })),
        addedTransporter({
          id: 'added-zephyrine-haulage',
          name: 'Zephyrine Haulage',
          typeLabel: 'Commercial'
        })
      ]
    }

    const list = listOf('transporters-tab', { search }, data)

    expect(list.tabs[0].label).toBe(
      listWords.tabs.addresses.labelWithCount.replace('{count}', '2')
    )
    expect(list.tabs[1].label).toBe(
      listWords.tabs.transporters.labelWithCount.replace('{count}', '1')
    )
    expect(list.searchSummary.forSearchText).toBe(
      listWords.searchSummary.forSearchText.replace('{search}', search)
    )
  })
})
