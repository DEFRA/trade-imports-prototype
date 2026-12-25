import { describe, expect, it, vi } from 'vitest'
import { journeyContext } from '../../../test-support/converted-journey-context'

const commodities = require('./commodities')
const { consignmentDetailsPageOf } = require('./consignment-details')

const consignmentDetailsPage = consignmentDetailsPageOf()

const { contextForPage, pageWordsOf } = journeyContext('sign-in-to-dashboard')

const { germinal, errors } = pageWordsOf('consignment-details')

const germinalSpeciesId = commodities.germinalCommodities()[0].species[0].id

const sessionWith = (speciesId) => {
  const data = {}
  commodities.chooseSpecies(data, [speciesId])
  return data
}

const germinalSession = () => sessionWith(germinalSpeciesId)

const submitted = (body, data) =>
  contextForPage('consignment-details', {
    body: { action: 'continue', ...body },
    data
  })

const validated = (ctx) => {
  const outcome = consignmentDetailsPage.validate(ctx)
  return {
    outcome,
    redirect: outcome.ok && consignmentDetailsPage.process(ctx, outcome.value)
  }
}

const germinalAnswers = (overrides = {}) => ({
  germinalQuantity: { [germinalSpeciesId]: '12' },
  germinalPackages: { [germinalSpeciesId]: '3' },
  storageTemperature: 'Chilled',
  ...overrides
})

describe('consignment details of a germinal products consignment', () => {
  it('stores the quantity, the packages and the temperature', () => {
    const ctx = submitted(germinalAnswers(), germinalSession())

    validated(ctx)

    expect(ctx.data).toMatchObject({
      germinalQuantity: { [germinalSpeciesId]: '12' },
      germinalPackages: { [germinalSpeciesId]: '3' },
      storageTemperature: 'Chilled'
    })
  })

  it('asks for no number of animals', () => {
    const { outcome } = validated(
      submitted(germinalAnswers(), germinalSession())
    )

    expect(outcome.ok).toBe(true)
  })

  it.each([
    ['', germinal.errors.quantityMissing],
    ['0', germinal.errors.quantityInvalid]
  ])('refuses the quantity %j with the page file error', (quantity, text) => {
    const { outcome } = validated(
      submitted(
        germinalAnswers({
          germinalQuantity: { [germinalSpeciesId]: quantity }
        }),
        germinalSession()
      )
    )

    expect(outcome.errors[`germinalQuantity-${germinalSpeciesId}`].text).toBe(
      text
    )
  })

  it('refuses a number of packages that is not a whole number above 0', () => {
    const { outcome } = validated(
      submitted(
        germinalAnswers({ germinalPackages: { [germinalSpeciesId]: '1.5' } }),
        germinalSession()
      )
    )

    expect(outcome.errors[`germinalPackages-${germinalSpeciesId}`].text).toBe(
      germinal.errors.packagesInvalid
    )
  })

  it('accepts no number of packages', () => {
    const { outcome } = validated(
      submitted(
        germinalAnswers({ germinalPackages: { [germinalSpeciesId]: '' } }),
        germinalSession()
      )
    )

    expect(outcome.ok).toBe(true)
  })

  it.each([undefined, 'Warm'])(
    'refuses the temperature %j with the page file error',
    (storageTemperature) => {
      vi.spyOn(console, 'warn').mockImplementation(() => {})

      const { outcome } = validated(
        submitted(germinalAnswers({ storageTemperature }), germinalSession())
      )

      expect(outcome.errors.storageTemperature.text).toBe(
        germinal.errors.temperatureMissing
      )
    }
  )

  it('offers the temperatures from the page file with the stored one chosen', () => {
    const model = {}

    consignmentDetailsPage.get(
      submitted({}, { ...germinalSession(), storageTemperature: 'Frozen' }),
      model
    )

    expect(model.asksGerminalQuestions).toBe(true)
    expect(model.temperatureItems).toEqual(
      germinal.temperature.options.map(({ value, text }) => ({
        value,
        text,
        checked: value === 'Frozen'
      }))
    )
  })
})

describe('consignment details of any other consignment', () => {
  const cattleId = 'cattle-bos-taurus'

  it('asks for the number of animals and no germinal answer', () => {
    const model = {}

    consignmentDetailsPage.get(submitted({}, sessionWith(cattleId)), model)

    expect(model.asksGerminalQuestions).toBe(false)
    expect(model.temperatureItems).toEqual([])
  })

  it('refuses a missing number of animals', () => {
    const { outcome } = validated(submitted({}, sessionWith(cattleId)))

    expect(outcome.errors[`numberOfAnimals-${cattleId}`].text).toBe(
      errors.numberOfAnimalsMissing
    )
  })

  it('keeps no temperature or number of packages from an earlier germinal consignment', () => {
    const ctx = submitted(
      { numberOfAnimals: { [cattleId]: '4' }, storageTemperature: 'Chilled' },
      {
        ...sessionWith(cattleId),
        storageTemperature: 'Chilled',
        germinalPackages: { [germinalSpeciesId]: '3' }
      }
    )

    validated(ctx)

    expect(ctx.data).not.toHaveProperty('storageTemperature')
    expect(ctx.data).not.toHaveProperty('germinalPackages')
    expect(ctx.data.numberOfAnimals).toEqual({ [cattleId]: '4' })
  })
})
