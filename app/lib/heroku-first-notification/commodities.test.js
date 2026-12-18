import { afterEach, describe, expect, it, vi } from 'vitest'

const commodities = require('./commodities')
import {
  contextWith,
  JOURNEY_ID,
  pageAddressOf,
  speciesIdOf
} from '../../../test-support/heroku-first-notification-context'

const CATTLE = 'cattle-bos-taurus'
const BISON = 'cattle-bison-bison'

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

describe('the fields that identify an animal', () => {
  const commodityOf = (commodityId) =>
    commodities.liveCommodities().find(({ id }) => id === commodityId)

  it('are the fields of the commodity code, else the fields of the commodity itself', () => {
    expect(commodities.identifierFieldIdsOf(commodityOf('cattle'))).toEqual([
      'ear-tag',
      'passport'
    ])
    expect(commodities.identifierFieldIdsOf(commodityOf('sheep'))).toEqual([
      'ear-tag'
    ])
    expect(commodities.identifierFieldIdsOf(commodityOf('bees'))).toEqual([])
  })

  it('make the journey need identification exactly while a chosen commodity has some', () => {
    const data = {}

    commodities.chooseSpecies(data, [speciesIdOf('cattle')])
    expect(data.needsAnimalIdentification).toBe(true)

    commodities.chooseSpecies(data, [
      speciesIdOf('cattle'),
      speciesIdOf('bees')
    ])
    expect(data.needsAnimalIdentification).toBe(true)

    commodities.chooseSpecies(data, [speciesIdOf('bees')])
    expect(data.needsAnimalIdentification).toBe(false)
  })

  it('stop being needed when the last commodity with fields is removed', () => {
    const data = dataWithCattle([CATTLE])
    const ctx = contextWith({ data, body: { removeCommodity: 'cattle' } })
    vi.spyOn(console, 'warn').mockImplementation(() => {})

    commodities.applyRemoval(ctx, commodities.requestedRemoval(ctx))

    expect(data.needsAnimalIdentification).toBe(false)
  })
})

describe('the unweaned animals question', () => {
  it('is asked for cattle and pigs and not for sheep', () => {
    const asked = (commodityId) => {
      const data = {}
      commodities.chooseSpecies(data, [speciesIdOf(commodityId)])
      return commodities.asksAboutUnweanedAnimals(data)
    }

    expect(asked('cattle')).toBe(true)
    expect(asked('pig')).toBe(true)
    expect(asked('sheep')).toBe(false)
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

    expect(outcome).toEqual({ redirect: ctx.page.path })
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
      redirect: pageAddressOf('what-are-you-importing')
    })
    expect(warn).toHaveBeenCalledTimes(1)
    expect(warn).toHaveBeenCalledWith(
      'Last commodity removed, back to what are you importing',
      { journeyId: JOURNEY_ID, pageId: 'page-id', removedId: 'cattle' }
    )
  })

  it('ignores a commodity it does not have and warns once with the id asked for', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
    const ctx = contextWith({
      data: dataWithCattle(),
      body: { removeCommodity: 'unicorn' }
    })

    expect(commodities.requestedRemoval(ctx)).toBeUndefined()
    expect(warn).toHaveBeenCalledTimes(1)
    expect(warn).toHaveBeenCalledWith(
      'Unknown removal ignored, carried on as save and continue',
      { journeyId: JOURNEY_ID, pageId: 'page-id', removalId: 'unicorn' }
    )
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

describe('the commodities chosen as code and name', () => {
  it('lists cattle once and each other live mammal by its common name', () => {
    const data = dataWithCattle([
      CATTLE,
      BISON,
      'other-live-mammals-1-aepyceros-spp',
      'other-live-mammals-2-alcelaphus-spp'
    ])

    expect(commodities.chosenCommoditiesOf(data)).toEqual([
      { code: '0102', name: 'Cattle' },
      { code: '01061900', name: 'Impala' },
      { code: '01061900', name: 'Hartebeest' }
    ])
  })
})

describe('the totals of a consignment', () => {
  const dogId = speciesIdOf('dog')

  it('adds the whole numbers of animals of every chosen species', () => {
    const data = dataWithCattle([CATTLE, BISON])
    data.numberOfAnimals = { [CATTLE]: '2', [BISON]: '3' }

    expect(commodities.totalNumberOfAnimals(data)).toBe(5)
  })

  it.each(['0', '-1', '2.5', 'abc', ''])(
    'counts no animals for the answer %j',
    (answer) => {
      const data = dataWithCattle([CATTLE, dogId])
      data.numberOfAnimals = { [CATTLE]: '2', [dogId]: answer }

      expect(commodities.totalNumberOfAnimals(data)).toBe(2)
    }
  )

  it('adds the whole numbers of packages of every chosen species', () => {
    const data = dataWithCattle([CATTLE, BISON, dogId])
    data.numberOfPackages = { [CATTLE]: '4', [BISON]: '6', [dogId]: '-3' }

    expect(commodities.totalNumberOfPackages(data)).toBe(10)
  })

  it('does not count a number of packages that is not whole', () => {
    const data = dataWithCattle([CATTLE, BISON])
    data.numberOfPackages = { [CATTLE]: '4', [BISON]: '2.5' }

    expect(commodities.totalNumberOfPackages(data)).toBe(4)
  })

  it('does not count packages of a species that is not chosen', () => {
    const data = dataWithCattle([CATTLE])
    data.numberOfPackages = { [CATTLE]: '4', [BISON]: '6' }

    expect(commodities.totalNumberOfPackages(data)).toBe(4)
  })

  it('has no packages before any are answered', () => {
    expect(commodities.totalNumberOfPackages({})).toBe(0)
  })
})
