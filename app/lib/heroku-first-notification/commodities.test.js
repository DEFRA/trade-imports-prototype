import { afterEach, describe, expect, it, vi } from 'vitest'

const commodities = require('./commodities')

const CATTLE = 'cattle-bos-taurus'
const BISON = 'cattle-bison-bison'

const contextWith = ({ body = {}, data = {} } = {}) => ({
  body,
  data,
  journey: { id: 'journey-id', basePath: '/journey-base' },
  page: { id: 'page-id', path: '/journey-base/page-id' }
})

const dataWithCattle = (speciesIds = [CATTLE]) => {
  const data = { numberOfAnimals: {}, numberOfPackages: {} }
  commodities.chooseSpecies(data, speciesIds)
  speciesIds.forEach((speciesId) => {
    data.numberOfAnimals[speciesId] = '3'
    data.numberOfPackages[speciesId] = '1'
  })
  return data
}

afterEach(() => vi.restoreAllMocks())

describe('choosing species', () => {
  it('stores the species, their selection records and the primary commodity', () => {
    const data = {}

    commodities.chooseSpecies(data, [CATTLE, 'not-a-species'])

    expect(data).toMatchObject({
      selectedSpecies: [CATTLE],
      commoditySelections: [
        {
          type: 'species',
          commodityId: 'cattle',
          commodityCode: '0102',
          speciesId: CATTLE
        }
      ],
      commodityId: 'cattle',
      commodityCode: '0102',
      commodityName: 'Cattle'
    })
  })

  it('clears the primary commodity when no species is chosen', () => {
    const data = dataWithCattle()

    commodities.chooseSpecies(data, [])

    expect(data).toMatchObject({
      selectedSpecies: [],
      commodityId: null,
      commodityCode: null,
      commodityName: null
    })
  })

  it('gives the search a selection key for each chosen species', () => {
    expect(
      commodities.searchSelectionsOf(dataWithCattle([CATTLE, BISON]))
    ).toEqual([`species:${CATTLE}`, `species:${BISON}`])
  })
})

describe('the commodities on consignment details', () => {
  it('lists one row for each chosen commodity', () => {
    expect(
      commodities.consignmentRows(dataWithCattle([CATTLE, BISON]))
    ).toEqual([
      {
        commodityId: 'cattle',
        speciesId: null,
        code: '0102',
        name: 'Cattle',
        removeBy: 'commodity'
      }
    ])
  })

  it('lists one input group for each species, with the answers given', () => {
    const [group] = commodities.consignmentGroups(dataWithCattle([CATTLE]))

    expect(group.heading).toBe('Cattle (0102)')
    expect(group.speciesEntries).toEqual([
      {
        speciesId: CATTLE,
        speciesName: 'Bos taurus',
        numberOfAnimals: '3',
        numberOfPackages: '1',
        asksForPackages: true
      }
    ])
  })

  it('asks for packages only for the commodities that ask for them', () => {
    const asking = commodities
      .liveCommodities()
      .filter(({ asksForPackages }) => asksForPackages)
      .map(({ id }) => id)

    expect(asking.sort()).toEqual(
      [
        'cat',
        'cattle',
        'dog',
        'ferret',
        'goat',
        'horse',
        'other-live-mammals',
        'pig',
        'sheep'
      ].sort()
    )
    expect(
      commodities
        .liveCommodities()
        .some(({ asksForPackages }) => !asksForPackages)
    ).toBe(true)
  })
})

describe('removing a commodity', () => {
  it('drops its species and their answers and stays on the page while others remain', () => {
    const data = dataWithCattle([CATTLE])
    const otherSpeciesId = commodities
      .liveCommodities()
      .find(({ id }) => id !== 'cattle').species[0].id
    commodities.chooseSpecies(data, [CATTLE, otherSpeciesId])
    data.numberOfAnimals[otherSpeciesId] = '2'
    const ctx = contextWith({ data, body: { removeCommodity: 'cattle' } })

    const outcome = commodities.applyRemoval(
      ctx,
      commodities.requestedRemoval(ctx)
    )

    expect(outcome).toEqual({ redirect: '/journey-base/page-id' })
    expect(data.selectedSpecies).toEqual([otherSpeciesId])
    expect(data.numberOfAnimals).toEqual({ [otherSpeciesId]: '2' })
  })

  it('goes back to what are you importing and logs once when the last commodity is removed', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
    const ctx = contextWith({
      data: dataWithCattle(),
      body: { removeCommodity: 'cattle' }
    })

    const outcome = commodities.applyRemoval(
      ctx,
      commodities.requestedRemoval(ctx)
    )

    expect(outcome).toEqual({
      redirect: '/journey-base/what-are-you-importing'
    })
    expect(warn).toHaveBeenCalledTimes(1)
    expect(warn.mock.calls[0].slice(1)).toEqual([
      'journey-id',
      'page-id',
      'cattle'
    ])
  })

  it('ignores a commodity it does not have and warns once with the id asked for', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
    const ctx = contextWith({
      data: dataWithCattle(),
      body: { removeCommodity: 'unicorn' }
    })

    expect(commodities.requestedRemoval(ctx)).toBeUndefined()
    expect(warn).toHaveBeenCalledTimes(1)
    expect(warn.mock.calls[0].slice(1)).toEqual([
      'journey-id',
      'page-id',
      'unicorn'
    ])
  })

  it('removes a chosen species by its own id', () => {
    const ctx = contextWith({
      data: dataWithCattle([CATTLE, BISON]),
      body: { removeSpecies: BISON }
    })

    commodities.applyRemoval(ctx, commodities.requestedRemoval(ctx))

    expect(ctx.data.selectedSpecies).toEqual([CATTLE])
  })
})
