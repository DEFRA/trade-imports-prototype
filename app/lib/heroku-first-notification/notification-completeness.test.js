import { describe, expect, it } from 'vitest'

const commodities = require('./commodities')
const { completenessOf } = require('./notification-completeness')
import {
  completeSession,
  contextForPage,
  speciesIdOf,
  useFixedClock
} from '../../../test-support/heroku-first-notification-context'

const completenessOfData = (data) =>
  completenessOf(contextForPage('review-notification', { data }))

describe('the completeness of a notification', () => {
  useFixedClock(new Date(2026, 11, 17, 15, 30))

  it('is complete in every part for the preview session', () => {
    const complete = completenessOfData(completeSession())

    expect(Object.values(complete).every(Boolean)).toBe(true)
  })

  it('is incomplete in every part but the identifier minimum for an empty session', () => {
    expect(completenessOfData({})).toEqual({
      origin: false,
      commodity: false,
      consignmentDetails: false,
      additionalDetails: false,
      importReason: false,
      arrival: false,
      transporter: false,
      addresses: false,
      identifierMinimum: true,
      contactAddress: false
    })
  })

  it('needs a region of origin code when the origin asks for one', () => {
    const data = {
      ...completeSession(),
      regionOfOriginRequired: 'Yes',
      regionOfOriginCodeSuffix: ''
    }

    expect(completenessOfData(data).origin).toBe(false)
  })

  it('accepts a region of origin code when the origin asks for one', () => {
    const data = {
      ...completeSession(),
      regionOfOriginRequired: 'Yes',
      regionOfOriginCodeSuffix: '12'
    }

    expect(completenessOfData(data).origin).toBe(true)
  })

  it('needs at least one animal of each species', () => {
    const data = completeSession()
    const [speciesId] = data.selectedSpecies
    data.numberOfAnimals = { [speciesId]: '0' }

    expect(completenessOfData(data).consignmentDetails).toBe(false)
  })

  it('needs a certification purpose the page lists', () => {
    const data = { ...completeSession(), certificationPurpose: 'Not listed' }

    expect(completenessOfData(data).additionalDetails).toBe(false)
  })

  it('needs an import reason the page lists', () => {
    const data = { ...completeSession(), importReason: 'Not listed' }

    expect(completenessOfData(data).importReason).toBe(false)
  })

  it('needs a purpose in the internal market the page lists', () => {
    const data = { ...completeSession(), internalMarketPurpose: 'Not listed' }

    expect(completenessOfData(data).importReason).toBe(false)
  })

  it.each([
    ['7 days before today', '10/12/2026', true],
    ['8 days before today', '9/12/2026', false],
    ['6 months after today', '17/6/2027', true],
    ['a day over 6 months after today', '18/6/2027', false]
  ])(
    'takes an arrival date %s as inside the picker bounds: %s',
    (_, date, isInside) => {
      const data = { ...completeSession(), arrivalDateAtPort: date }

      expect(completenessOfData(data).arrival).toBe(isInside)
    }
  )

  it('needs a transporter', () => {
    const data = { ...completeSession(), transporter: null }

    expect(completenessOfData(data).transporter).toBe(false)
  })

  it('needs a CPH number when the addresses ask for one', () => {
    const data = { ...completeSession(), cphNumber: '' }

    expect(completenessOfData(data).addresses).toBe(false)
  })

  describe('for a dog', () => {
    const dogSession = () => {
      const data = completeSession()
      const dogSpeciesId = speciesIdOf('dog')
      commodities.chooseSpecies(data, [dogSpeciesId])
      data.numberOfAnimals = { [dogSpeciesId]: '1' }
      data.cphNumber = '12/345/6789'
      return data
    }

    it('needs a permanent address', () => {
      expect(completenessOfData(dogSession()).addresses).toBe(false)
    })

    it('accepts the destination as the permanent address', () => {
      const data = {
        ...dogSession(),
        permanentAddressSameAsDestination: 'yes',
        permanentAddress: { name: 'Tech Imports Ltd' }
      }

      expect(completenessOfData(data).addresses).toBe(true)
    })
  })

  it('needs a contact address the page lists', () => {
    const data = { ...completeSession(), contactAddressId: 'not-listed' }

    expect(completenessOfData(data).contactAddress).toBe(false)
  })

  describe('for several species where one asks for identification', () => {
    const sessionWithBeesAdded = () => {
      const data = completeSession()
      commodities.chooseSpecies(data, [
        ...data.selectedSpecies,
        speciesIdOf('bees')
      ])
      return data
    }

    it('needs a complete animal for the species that asks for identification', () => {
      const data = { ...sessionWithBeesAdded(), animalIdentifiers: {} }

      expect(completenessOfData(data).identifierMinimum).toBe(false)
    })

    it('accepts a complete animal for the species that asks for identification', () => {
      expect(completenessOfData(sessionWithBeesAdded()).identifierMinimum).toBe(
        true
      )
    })
  })
})
