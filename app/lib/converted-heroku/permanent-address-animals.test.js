import { afterEach, describe, expect, it, vi } from 'vitest'
import { expectOneLog } from '../../../test-support/converted-journey-context'
import {
  contextForPage,
  dogSession,
  pageAddressOf
} from '../../../test-support/heroku-first-notification-context'

const { permanentAddressAnimalsPageOf } = require('./permanent-address-animals')
const { speciesAskingForPermanentAddress } = require('./commodities')
const { filled } = require('./filled-text')

const PAGE_ID = 'permanent-address-animals'

const permanentAddressAnimalsPage = permanentAddressAnimalsPageOf()

const animalKeyOf = (data) => `${speciesAskingForPermanentAddress(data)[0]}:0`

const contextWith = (data, body = {}) => contextForPage(PAGE_ID, { data, body })

const completeNewAddress = {
  name: 'Paws Rescue',
  addressLine1: '1 High Street',
  addressLine2: '',
  townOrCity: 'Leeds',
  county: '',
  postcode: 'LS1 1AA',
  email: 'paws@example.com',
  phone: '01132 000000'
}

describe('the permanent address page', () => {
  afterEach(() => vi.restoreAllMocks())

  it('clears a stored permanent address and logs once when opened without the not-at-destination answer', () => {
    const info = vi.spyOn(console, 'info').mockImplementation(() => {})
    const data = {
      ...dogSession(),
      permanentAddressSameAsDestination: 'yes',
      permanentAddress: { name: 'Tech Imports Ltd' },
      permanentAddressId: 'tech-imports-ltd'
    }
    const ctx = contextWith(data)

    permanentAddressAnimalsPage.load(ctx)

    expect(data).toMatchObject({
      permanentAddressSameAsDestination: 'no',
      permanentAddress: null,
      permanentAddressId: null,
      permanentAddressSummary: null
    })
    expectOneLog(info, 'Permanent address cleared on opening', {}, ctx)
  })

  it('keeps the stored address and logs nothing when opened with the not-at-destination answer', () => {
    const info = vi.spyOn(console, 'info').mockImplementation(() => {})
    const data = {
      ...dogSession(),
      permanentAddressSameAsDestination: 'no',
      permanentAddress: { name: 'Paws Rescue' }
    }

    permanentAddressAnimalsPage.load(contextWith(data))

    expect(data.permanentAddress).toEqual({ name: 'Paws Rescue' })
    expect(info).not.toHaveBeenCalled()
  })

  it('stores the destination for an animal that is kept there and answers yes', () => {
    const data = dogSession()
    const animalKey = animalKeyOf(data)
    const ctx = contextWith(data, {
      permanentAddressChoice: { [animalKey]: 'same-as-pod' }
    })

    const result = permanentAddressAnimalsPage.validate(ctx)
    permanentAddressAnimalsPage.process(ctx, result.value)

    expect(data.permanentAddressSameAsDestination).toBe('yes')
    expect(data.permanentAddress.name).toBe(data.placeOfDestinationAddress.name)
  })

  it('refuses the destination when there is no place of destination', () => {
    const data = dogSession()
    delete data.placeOfDestinationAddress
    const animalKey = animalKeyOf(data)

    const result = permanentAddressAnimalsPage.validate(
      contextWith(data, {
        permanentAddressChoice: { [animalKey]: 'same-as-pod' }
      })
    )

    expect(result.ok).toBe(false)
    expect(result.errors[`permanentAddressChoice-${animalKey}`].text).toBe(
      contextWith(data).page.content.text.errors.noDestination
    )
  })

  it('refuses a new address with a missing field and names the animal in the summary', () => {
    const data = dogSession()
    const animalKey = animalKeyOf(data)
    const ctx = contextWith(data, {
      permanentAddressChoice: { [animalKey]: 'new-address' },
      permanentAddressDetails: {
        [animalKey]: { ...completeNewAddress, postcode: '' }
      }
    })

    const result = permanentAddressAnimalsPage.validate(ctx)
    const model = { errors: result.errors, values: result.values }
    permanentAddressAnimalsPage.get(ctx, model)

    expect(model.errorList).toHaveLength(1)
    expect(model.errorList[0].text).toBe(
      filled(ctx.page.content.text.errors.summary.postcode, {
        animal: model.animals[0].heading
      })
    )
  })

  it('heads each animal with its Latin name and its number', () => {
    const model = {}

    permanentAddressAnimalsPage.get(contextWith(dogSession()), model)

    expect(model.animals.map(({ heading }) => heading)).toEqual([
      'Canis familiaris 1'
    ])
  })

  it('heads each animal with its common name before its Latin name when the journey names species that way', () => {
    const model = {}

    permanentAddressAnimalsPageOf({ speciesWithCommonName: true }).get(
      contextWith(dogSession()),
      model
    )

    expect(model.animals.map(({ heading }) => heading)).toEqual([
      'Domestic dog (Canis familiaris) 1'
    ])
  })

  it('stores a new address and works out the single address summary', () => {
    const data = dogSession()
    const animalKey = animalKeyOf(data)
    const ctx = contextWith(data, {
      permanentAddressChoice: { [animalKey]: 'new-address' },
      permanentAddressDetails: { [animalKey]: completeNewAddress }
    })

    const result = permanentAddressAnimalsPage.validate(ctx)
    permanentAddressAnimalsPage.process(ctx, result.value)

    expect(data.permanentAddressSameAsDestination).toBe('no')
    expect(data.permanentAddress).toEqual({
      name: 'Paws Rescue',
      addressLines: ['1 High Street', 'Leeds', 'LS1 1AA'],
      country: 'United Kingdom'
    })
  })

  it('summarises the addresses of several animals with their number', () => {
    const data = dogSession()
    const [speciesId] = speciesAskingForPermanentAddress(data)
    data.numberOfAnimals = { [speciesId]: '2' }
    const ctx = contextWith(data, {
      permanentAddressChoice: {
        [`${speciesId}:0`]: 'new-address',
        [`${speciesId}:1`]: 'same-as-pod'
      },
      permanentAddressDetails: { [`${speciesId}:0`]: completeNewAddress }
    })

    const result = permanentAddressAnimalsPage.validate(ctx)
    permanentAddressAnimalsPage.process(ctx, result.value)

    expect(data.permanentAddressSummary).toBe(
      filled(ctx.page.content.text.summary, { count: 2 })
    )
  })

  describe('with two animals of which only the second is answered', () => {
    const twoDogsAnswering = (stored, body) => {
      const data = dogSession()
      const [speciesId] = speciesAskingForPermanentAddress(data)
      data.numberOfAnimals = { [speciesId]: '2' }
      data.permanentAnimalAddresses = stored(speciesId)
      const ctx = contextWith(data, body(speciesId))
      const result = permanentAddressAnimalsPage.validate(ctx)
      permanentAddressAnimalsPage.process(ctx, result.value)
      return data
    }
    const secondAnimalNewAddress = (speciesId) => ({
      permanentAddressChoice: { [`${speciesId}:1`]: 'new-address' },
      permanentAddressDetails: { [`${speciesId}:1`]: completeNewAddress }
    })

    it('stores the second animal address as the permanent address', () => {
      const data = twoDogsAnswering(() => ({}), secondAnimalNewAddress)

      expect(data.permanentAddress).toEqual({
        name: 'Paws Rescue',
        addressLines: ['1 High Street', 'Leeds', 'LS1 1AA'],
        country: 'United Kingdom'
      })
      expect(data.permanentAddressId).toBeNull()
    })

    it('stores the second animal id rather than one left from the first animal', () => {
      const data = twoDogsAnswering(
        (speciesId) => ({
          [`${speciesId}:0`]: { choice: '', addressId: 'older-address-id' }
        }),
        secondAnimalNewAddress
      )

      expect(data.permanentAddressId).toBeNull()
      expect(data.permanentAddress.name).toBe('Paws Rescue')
    })
  })

  it('redirects to the overview on save and return', () => {
    const data = dogSession()
    const ctx = contextWith(data, { action: 'hub' })

    const result = permanentAddressAnimalsPage.process(ctx, {
      choices: {},
      details: {}
    })

    expect(result).toEqual({ redirect: pageAddressOf('notification-hub') })
  })
})
