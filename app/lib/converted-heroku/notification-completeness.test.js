import { describe, expect, it } from 'vitest'
import {
  journeyContext,
  speciesIdOf,
  useFixedClock
} from '../../../test-support/converted-journey-context'

const commodities = require('./commodities')
const { identificationCards } = require('./identification-entries')
const {
  completenessOf,
  isNotificationComplete,
  overviewStatusesOf
} = require('./notification-completeness')
import {
  completeSession,
  dogSession,
  contextForPage
} from '../../../test-support/heroku-first-notification-context'

const completenessOfData = (data) =>
  completenessOf(contextForPage('review-notification', { data }), {
    asksForContactAddress: true
  })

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

  it('takes the arrival as complete with no arrival date only while a template is being made', () => {
    const { arrivalDateAtPort, ...withoutArrivalDate } = completeSession()

    expect(arrivalDateAtPort).toBeDefined()
    expect(
      completenessOfData({ ...withoutArrivalDate, templateBeingMade: {} })
        .arrival
    ).toBe(true)
    expect(completenessOfData(withoutArrivalDate).arrival).toBe(false)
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

  describe('for germinal products only', () => {
    const germinalSession = () => {
      const data = completeSession()
      const speciesId = 'cattle-embryos-ova-bos-taurus'
      return {
        ...data,
        selectedSpecies: [speciesId],
        germinalProductsOnly: true,
        numberOfAnimals: {},
        germinalQuantity: { [speciesId]: '12' },
        germinalPackages: { [speciesId]: '3' },
        storageTemperature: 'Chilled'
      }
    }

    it('takes the commodity details as complete with a quantity and a storage temperature', () => {
      expect(completenessOfData(germinalSession()).consignmentDetails).toBe(
        true
      )
    })

    it('needs a quantity of at least one', () => {
      const data = germinalSession()
      data.germinalQuantity = { 'cattle-embryos-ova-bos-taurus': '0' }

      expect(completenessOfData(data).consignmentDetails).toBe(false)
    })

    it('needs a storage temperature', () => {
      const data = { ...germinalSession(), storageTemperature: '' }

      expect(completenessOfData(data).consignmentDetails).toBe(false)
    })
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
    const dogSessionWithCph = () => ({
      ...dogSession(),
      cphNumber: '12/345/6789'
    })

    it('needs a permanent address', () => {
      expect(completenessOfData(dogSessionWithCph()).addresses).toBe(false)
    })

    it('accepts the destination as the permanent address', () => {
      const data = {
        ...dogSessionWithCph(),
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

describe('the statuses of the overview rows', () => {
  useFixedClock(new Date(2026, 11, 17, 15, 30))

  const ctxOf = (data) => contextForPage('notification-hub', { data })
  const statusesOfData = (data) =>
    overviewStatusesOf(ctxOf(data), { asksForContactAddress: true })

  it('are complete for every row of the preview session', () => {
    expect(
      Object.values(statusesOfData(completeSession())).every(Boolean)
    ).toBe(true)
  })

  it('are to do for every row of an empty session, with identification complete as no animal needs it', () => {
    expect(statusesOfData({})).toEqual({
      origin: false,
      commodity: false,
      importReason: false,
      consignmentDetails: false,
      identification: true,
      additionalDetails: false,
      arrival: false,
      transitCountries: false,
      transporter: false,
      uploadedDocuments: false,
      addresses: false,
      contactAddress: false
    })
  })

  it('leave identification to do while an animal of a species that needs it has no complete entry', () => {
    const data = completeSession()
    const [speciesId] = data.selectedSpecies
    data.animalIdentifiers[speciesId].pop()

    expect(statusesOfData(data).identification).toBe(false)
  })

  it('complete identification once every animal has a complete entry', () => {
    expect(statusesOfData(completeSession()).identification).toBe(true)
  })

  it('leave transit countries to do until a country is chosen', () => {
    const data = { ...completeSession(), transitCountries: [] }

    expect(statusesOfData(data).transitCountries).toBe(false)
  })

  it('complete transit countries once a country is chosen', () => {
    expect(statusesOfData(completeSession()).transitCountries).toBe(true)
  })

  it('leave uploaded documents to do until a document is uploaded', () => {
    const data = { ...completeSession(), uploadedDocuments: [] }

    expect(statusesOfData(data).uploadedDocuments).toBe(false)
  })

  it('complete uploaded documents once a document is uploaded', () => {
    expect(statusesOfData(completeSession()).uploadedDocuments).toBe(true)
  })

  it('leave the whole notification complete when no document is uploaded', () => {
    const data = { ...completeSession(), uploadedDocuments: [] }

    expect(
      isNotificationComplete(ctxOf(data), { asksForContactAddress: true })
    ).toBe(true)
  })
})

describe('the completeness of a notification under other journey options', () => {
  const signIn = journeyContext('sign-in-to-dashboard')
  const signInIdentificationOptions = {
    speciesWithCommonName: true,
    identificationByFieldSet: true
  }
  const signInCtxOf = (data) =>
    signIn.contextForPage('review-notification', { data })

  it('meets the identifier minimum with only the field set identifiers filled, and flags no species', () => {
    const data = signIn.completeSession()
    commodities.chooseSpecies(
      data,
      ['cattle-bos-taurus', 'sheep-ovis-aries'],
      signInIdentificationOptions
    )
    Object.assign(data, {
      numberOfAnimals: { 'cattle-bos-taurus': '1', 'sheep-ovis-aries': '1' },
      animalIdentifiers: {
        'cattle-bos-taurus': [{ 'identification-number': 'CATTLE-1' }],
        'sheep-ovis-aries': [{ 'identification-number': 'SHEEP-1' }]
      }
    })

    expect(
      completenessOf(signInCtxOf(data), {
        asksForContactAddress: false,
        identificationOptions: signInIdentificationOptions
      }).identifierMinimum
    ).toBe(true)
    expect(
      identificationCards(
        data,
        signIn.pageWordsOf('animal-identification-details'),
        signInIdentificationOptions
      ).map(({ isMinimumMissing }) => isMinimumMissing)
    ).toEqual([false, false])
  })

  it('is complete with no contact address and no contact address part when it asks for none', () => {
    const options = { asksForContactAddress: false }
    const ctx = contextForPage('review-notification', {
      data: { ...completeSession(), contactAddress: undefined }
    })

    expect(completenessOf(ctx, options)).toEqual({
      origin: true,
      commodity: true,
      consignmentDetails: true,
      additionalDetails: true,
      importReason: true,
      arrival: true,
      transporter: true,
      addresses: true,
      identifierMinimum: true
    })
    expect(isNotificationComplete(ctx, options)).toBe(true)
  })

  it('gives the overview no contact address row when it asks for none', () => {
    expect(
      Object.keys(
        overviewStatusesOf(signInCtxOf(signIn.completeSession()), {
          asksForContactAddress: false,
          identificationOptions: signInIdentificationOptions
        })
      )
    ).toEqual([
      'origin',
      'commodity',
      'importReason',
      'consignmentDetails',
      'identification',
      'additionalDetails',
      'arrival',
      'transitCountries',
      'transporter',
      'uploadedDocuments',
      'addresses'
    ])
  })
})
