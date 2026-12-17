import { afterEach, describe, expect, it, vi } from 'vitest'

const { whatAreYouImportingPage } = require('./what-are-you-importing')
const { reasonForImportPage } = require('./reason-for-import')
const { consignmentDetailsPage } = require('./consignment-details')
const {
  animalIdentificationDetailsPage
} = require('./animal-identification-details')
const { additionalAnimalDetailsPage } = require('./additional-animal-details')
const { arrivalDetailsPage } = require('./arrival-details')
const { transitCountriesPage } = require('./transit-countries')
const { transporterPage } = require('./transporter')
const commodities = require('./commodities')
const realData = require('../converted-heroku/real-data')
const { OVERVIEW_ADDRESS } = require('./save-and-return')
import {
  contextWith,
  expectUnlistedAnswerWarning,
  journeySession,
  speciesIdOf
} from '../../../test-support/heroku-first-notification-context'

const reasonWords = {
  selectOne: 'Choose one',
  reasons: [
    { value: 'Internal market', text: 'Internal market', hint: 'h' },
    { value: 'Transit', text: 'Transit', hint: 'h' },
    { value: 'Re-entry', text: 'Re-entry', hint: 'h' },
    {
      value: 'Temporary admission horses',
      text: 'Temporary admission horses',
      hint: 'h'
    }
  ],
  internalMarket: {
    purposes: [{ value: 'Breeding', text: 'Breeding', hint: 'h' }]
  },
  errors: {
    importReason: 'Reason words',
    internalMarketPurpose: 'Purpose words',
    destinationCountry: 'Country words',
    portOfExit: 'Port words',
    exitDateMissing: 'Missing date words',
    exitDateInvalid: 'Invalid date words'
  }
}

const consignmentWords = {
  errors: {
    numberOfAnimalsMissing: 'Missing number words',
    numberOfAnimalsInvalid: 'Invalid number words'
  }
}

const validated = (hook, ctx) => {
  const outcome = hook.validate(ctx)
  return { outcome, redirect: outcome.ok && hook.process(ctx, outcome.value) }
}

describe('what are you importing', () => {
  const words = { search: { missingError: 'Pick one words' } }

  it('shows the error from the page file when nothing is chosen', () => {
    const { outcome } = validated(
      whatAreYouImportingPage,
      contextWith({
        words,
        body: { action: 'continue', selectedSpecies: '[]' }
      })
    )

    expect(outcome.errors.commoditySearch.text).toBe('Pick one words')
  })

  it('shows the error from the page file when the only species posted is not a known one', () => {
    const { outcome } = validated(
      whatAreYouImportingPage,
      contextWith({
        words,
        body: { action: 'continue', selectedSpecies: ['nope'] }
      })
    )

    expect(outcome.ok).toBe(false)
    expect(outcome.errors.commoditySearch.text).toBe('Pick one words')
  })

  it('stores the chosen species and carries on', () => {
    const ctx = contextWith({
      words,
      body: { action: 'continue', selectedSpecies: '["cattle-bos-taurus"]' }
    })

    const { redirect } = validated(whatAreYouImportingPage, ctx)

    expect(ctx.data.selectedSpecies).toEqual(['cattle-bos-taurus'])
    expect(redirect).toBeUndefined()
  })

  it('redirects to the overview with no error when save and return is pressed with nothing chosen', () => {
    const ctx = contextWith({
      words,
      body: { action: 'hub', selectedSpecies: '[]' }
    })

    const { outcome, redirect } = validated(whatAreYouImportingPage, ctx)

    expect(outcome.ok).toBe(true)
    expect(redirect).toEqual({ redirect: OVERVIEW_ADDRESS })
  })
})

describe('reason for import', () => {
  const answered = (body, action = 'continue') =>
    contextWith({ words: reasonWords, body: { action, ...body } })

  it('continues with no reason chosen, storing none', () => {
    const ctx = answered({ importReason: '' })

    const { outcome } = validated(reasonForImportPage, ctx)

    expect(outcome.ok).toBe(true)
    expect(ctx.data.importReason).toBeNull()
  })

  it('refuses a reason the page does not list and keeps the reason already stored', () => {
    const ctx = answered({ importReason: 'Not a listed reason' })
    ctx.data.importReason = 'Transit'

    const { outcome } = validated(reasonForImportPage, ctx)

    expect(outcome.ok).toBe(false)
    expect(outcome.errors.importReason).toEqual({
      text: 'Reason words',
      href: '#import-reason'
    })
    expect(ctx.data.importReason).toBe('Transit')
  })

  it('lists in the journey session every answer the page stores', () => {
    const ctx = answered({ importReason: 'Internal market' })

    validated(reasonForImportPage, ctx)

    expect(journeySession()).toEqual(
      expect.arrayContaining(Object.keys(ctx.data))
    )
  })

  it('shows the follow-up error from the page file for a reason chosen without its follow-up', () => {
    const { outcome } = validated(
      reasonForImportPage,
      answered({ importReason: 'Internal market' })
    )

    expect(outcome.errors.internalMarketPurpose.text).toBe('Purpose words')
  })

  it('redirects to the overview, keeping the reason and no error, when save and return is pressed without the follow-up', () => {
    const ctx = answered({ importReason: 'Internal market' }, 'hub')

    const { outcome, redirect } = validated(reasonForImportPage, ctx)

    expect(outcome.ok).toBe(true)
    expect(ctx.data.importReason).toBe('Internal market')
    expect(ctx.data.internalMarketPurpose).toBeNull()
    expect(redirect).toEqual({ redirect: OVERVIEW_ADDRESS })
  })

  it('stores the follow-up of the reason chosen and drops the others', () => {
    const ctx = answered({
      importReason: 'Internal market',
      internalMarketPurpose: 'Breeding',
      transitDestinationCountry: 'France'
    })
    ctx.data.transitDestinationCountry = 'Spain'

    validated(reasonForImportPage, ctx)

    expect(ctx.data.internalMarketPurpose).toBe('Breeding')
    expect(ctx.data.transitDestinationCountry).toBeNull()
  })

  it('asks for a real exit date and a port of exit for temporary admission horses', () => {
    const { outcome } = validated(
      reasonForImportPage,
      answered({
        importReason: 'Temporary admission horses',
        temporaryAdmissionExitDate: '31/2/2027'
      })
    )

    expect(outcome.errors.temporaryAdmissionExitDate.text).toBe(
      'Invalid date words'
    )
    expect(outcome.errors.temporaryAdmissionPortOfExit.text).toBe('Port words')
  })

  it('asks for the exit date when it is missing', () => {
    const { outcome } = validated(
      reasonForImportPage,
      answered({ importReason: 'Temporary admission horses' })
    )

    expect(outcome.errors.temporaryAdmissionExitDate.text).toBe(
      'Missing date words'
    )
  })

  it('accepts a transit with a listed port and country', () => {
    const { outcome } = validated(
      reasonForImportPage,
      answered({
        importReason: 'Transit',
        transitExitBorderControlPost: 'Holyhead POE - GBHLY',
        transitDestinationCountry: 'France'
      })
    )

    expect(outcome.ok).toBe(true)
  })
})

describe('consignment details', () => {
  const withCattle = (body, action = 'continue') =>
    contextWith({
      words: consignmentWords,
      body: { action, ...body },
      data: {
        selectedSpecies: ['cattle-bos-taurus'],
        numberOfAnimals: {},
        numberOfPackages: {}
      }
    })

  it('shows the error for a missing number of animals', () => {
    const { outcome } = validated(consignmentDetailsPage, withCattle({}))

    expect(outcome.errors['numberOfAnimals-cattle-bos-taurus'].text).toBe(
      'Missing number words'
    )
  })

  it('shows the error for a number that is not a whole number above zero', () => {
    const { outcome } = validated(
      consignmentDetailsPage,
      withCattle({ numberOfAnimals: { 'cattle-bos-taurus': '0' } })
    )

    expect(outcome.errors['numberOfAnimals-cattle-bos-taurus'].text).toBe(
      'Invalid number words'
    )
  })

  it('refuses an invalid number of animals even when save and return is pressed', () => {
    const { outcome } = validated(consignmentDetailsPage, withCattle({}, 'hub'))

    expect(outcome.ok).toBe(false)
  })

  it('redirects to the overview when save and return is pressed with valid numbers', () => {
    const ctx = withCattle(
      { numberOfAnimals: { 'cattle-bos-taurus': '4' } },
      'hub'
    )

    const { redirect } = validated(consignmentDetailsPage, ctx)

    expect(ctx.data.numberOfAnimals).toEqual({ 'cattle-bos-taurus': '4' })
    expect(redirect).toEqual({ redirect: OVERVIEW_ADDRESS })
  })

  it('reads the number of animals from a bracketed field name', () => {
    const ctx = withCattle({ 'numberOfAnimals[cattle-bos-taurus]': '5' })

    validated(consignmentDetailsPage, ctx)

    expect(ctx.data.numberOfAnimals).toEqual({ 'cattle-bos-taurus': '5' })
  })
})

const panelsOf = (page, ctx) => {
  const model = {}
  page.get(ctx, model)
  return model.commodityGroups.flatMap(({ speciesPanels }) => speciesPanels)
}

describe('animal identification details', () => {
  const identificationWords = {
    identifierFields: {
      'ear-tag': 'Ear tag words',
      passport: 'Passport words'
    },
    activeEntryHeading: 'Details {speciesName} {number} of {total}',
    saveAndAddAnother: 'Add another words',
    saveAndFinish: 'Finish words'
  }
  const cattleId = 'cattle-bos-taurus'

  const withCattle = ({ numberOfAnimals, body = {}, identified = [] }) => {
    const data = { numberOfAnimals: { [cattleId]: String(numberOfAnimals) } }
    commodities.chooseSpecies(data, [cattleId])
    data.animalIdentifiers = { [cattleId]: identified }
    return contextWith({ words: identificationWords, body, data })
  }

  const entryOf = (earTag, passport) => ({ 'ear-tag': earTag, passport })

  it('offers the first animal not yet complete, numbered, with the field labels from the page file', () => {
    const [panel] = panelsOf(
      animalIdentificationDetailsPage,
      withCattle({ numberOfAnimals: 2 })
    )

    expect(panel.activeAnimal.headingText).toBe('Details Bos taurus 1 of 2')
    expect(panel.identifierFields).toEqual([
      { id: 'ear-tag', label: 'Ear tag words' },
      { id: 'passport', label: 'Passport words' }
    ])
    expect(panel.saveButtonText).toBe('Add another words')
  })

  it('saves the posted fields as the first animal and offers the second with the finish button', () => {
    const ctx = withCattle({
      numberOfAnimals: 2,
      body: {
        action: `save:${cattleId}`,
        identifiers: { [cattleId]: entryOf('E1', 'P1') }
      }
    })

    const { redirect } = validated(animalIdentificationDetailsPage, ctx)
    const [panel] = panelsOf(animalIdentificationDetailsPage, ctx)

    expect(ctx.data.animalIdentifiers).toEqual({
      [cattleId]: [entryOf('E1', 'P1')]
    })
    expect(redirect).toEqual({ redirect: '/journey-base/page-id' })
    expect(panel.activeAnimal.headingText).toBe('Details Bos taurus 2 of 2')
    expect(panel.saveButtonText).toBe('Finish words')
    expect(panel.savedAnimals).toEqual([
      {
        index: 0,
        label: 'Bos taurus 1',
        identifierValues: [
          { id: 'ear-tag', value: 'E1' },
          { id: 'passport', value: 'P1' }
        ]
      }
    ])
  })

  it('drops the saved animal a remove button names', () => {
    const ctx = withCattle({
      numberOfAnimals: 2,
      body: { action: `remove:${cattleId}:0` },
      identified: [entryOf('E1', 'P1'), entryOf('E2', 'P2')]
    })

    validated(animalIdentificationDetailsPage, ctx)

    expect(ctx.data.animalIdentifiers).toEqual({
      [cattleId]: [entryOf('E2', 'P2')]
    })
  })

  it('saves the animal of a one-animal species when continuing', () => {
    const ctx = withCattle({
      numberOfAnimals: 1,
      body: {
        action: 'continue',
        identifiers: { [cattleId]: entryOf('E1', 'P1') }
      }
    })

    const { redirect } = validated(animalIdentificationDetailsPage, ctx)

    expect(ctx.data.animalIdentifiers).toEqual({
      [cattleId]: [entryOf('E1', 'P1')]
    })
    expect(redirect).toBeUndefined()
  })

  it('leaves the animals of a many-animal species unsaved when continuing', () => {
    const ctx = withCattle({
      numberOfAnimals: 2,
      body: {
        action: 'continue',
        identifiers: { [cattleId]: entryOf('E1', 'P1') }
      }
    })

    validated(animalIdentificationDetailsPage, ctx)

    expect(ctx.data.animalIdentifiers).toEqual({ [cattleId]: [] })
  })

  it('saves the animal of a one-animal species and redirects to the overview on save and return', () => {
    const ctx = withCattle({
      numberOfAnimals: 1,
      body: {
        action: 'hub',
        identifiers: { [cattleId]: entryOf('E1', 'P1') }
      }
    })

    const { redirect } = validated(animalIdentificationDetailsPage, ctx)

    expect(ctx.data.animalIdentifiers[cattleId]).toEqual([entryOf('E1', 'P1')])
    expect(redirect).toEqual({ redirect: OVERVIEW_ADDRESS })
  })

  it('lists in the journey session every answer the animal identification page and the commodity choice store', () => {
    const ctx = withCattle({
      numberOfAnimals: 1,
      body: {
        action: 'continue',
        identifiers: { [cattleId]: entryOf('E1', 'P1') }
      }
    })
    validated(animalIdentificationDetailsPage, ctx)

    expect(journeySession()).toEqual(
      expect.arrayContaining(Object.keys(ctx.data))
    )
  })
})

describe('additional animal details', () => {
  afterEach(() => vi.restoreAllMocks())

  const additionalWords = {
    certificationPurpose: {
      options: [
        { value: 'Further keeping', text: 'Further keeping' },
        { value: 'Slaughter', text: 'Slaughter' }
      ]
    },
    unweanedAnimals: {
      options: [
        { value: 'Yes', text: 'Yes' },
        { value: 'No', text: 'No' }
      ]
    }
  }

  const answeredFor = (commodityId, body, data = {}) => {
    const ctx = contextWith({ words: additionalWords, body, data })
    commodities.chooseSpecies(ctx.data, [speciesIdOf(commodityId)])
    return ctx
  }

  it('offers the unweaned question for cattle and not for sheep', () => {
    const askedFor = (commodityId) => {
      const model = {}
      additionalAnimalDetailsPage.get(answeredFor(commodityId, {}), model)
      return model.asksAboutUnweanedAnimals
    }

    expect(askedFor('cattle')).toBe(true)
    expect(askedFor('sheep')).toBe(false)
  })

  it.each([
    ['continue', undefined],
    ['hub', { redirect: OVERVIEW_ADDRESS }]
  ])(
    'stores a listed purpose and unweaned answer on %s',
    (action, expected) => {
      const ctx = answeredFor('cattle', {
        action,
        certificationPurpose: 'Slaughter',
        unweanedAnimals: 'No'
      })

      const { redirect } = validated(additionalAnimalDetailsPage, ctx)

      expect(ctx.data).toMatchObject({
        certificationPurpose: 'Slaughter',
        unweanedAnimals: 'No'
      })
      expect(redirect).toEqual(expected)
    }
  )

  it('ignores a purpose the page does not list and warns once with the journey, the page and the field', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
    const ctx = answeredFor('cattle', {
      action: 'continue',
      certificationPurpose: 'Not listed'
    })

    validated(additionalAnimalDetailsPage, ctx)

    expect(ctx.data.certificationPurpose).toBeNull()
    expectUnlistedAnswerWarning(warn, 'certificationPurpose')
  })

  it.each(['continue', 'hub'])(
    'clears the unweaned answer on %s when the question is not asked',
    (action) => {
      const ctx = answeredFor(
        'sheep',
        { action, unweanedAnimals: 'Yes' },
        { unweanedAnimals: 'No' }
      )

      validated(additionalAnimalDetailsPage, ctx)

      expect(ctx.data.unweanedAnimals).toBeNull()
    }
  )

  it('lists in the journey session every answer the additional animal details page and the commodity choice store', () => {
    const ctx = answeredFor('cattle', {
      action: 'continue',
      certificationPurpose: 'Slaughter',
      unweanedAnimals: 'No'
    })

    validated(additionalAnimalDetailsPage, ctx)

    expect(journeySession()).toEqual(
      expect.arrayContaining(Object.keys(ctx.data))
    )
  })
})

describe('arrival details', () => {
  afterEach(() => vi.restoreAllMocks())

  const arrivalWords = {
    meansOfTransport: {
      selectOne: 'Choose',
      options: [
        { value: 'Air', text: 'Air' },
        { value: 'Road', text: 'Road' }
      ]
    },
    errors: { meansOfTransport: 'Means words' }
  }

  const arrived = (body, data = {}) =>
    contextWith({
      words: arrivalWords,
      body: { action: 'continue', portOfEntry: 'Port - 1', ...body },
      data
    })

  it('shows the error from the page file and stores nothing when there is no means of transport', () => {
    const ctx = arrived({ meansOfTransport: '' })

    const { outcome } = validated(arrivalDetailsPage, ctx)

    expect(outcome.errors.meansOfTransport).toEqual({
      text: 'Means words',
      href: '#means-of-transport'
    })
    expect(outcome.values.portOfEntry).toBe('Port - 1')
    expect(ctx.data.portOfEntry).toBeUndefined()
  })

  it('stores the other answers and redirects to the overview on save and return with no means of transport', () => {
    const ctx = arrived({ action: 'hub', meansOfTransport: '' })

    const { outcome, redirect } = validated(arrivalDetailsPage, ctx)

    expect(outcome.ok).toBe(true)
    expect(ctx.data.portOfEntry).toBe('Port - 1')
    expect(ctx.data.meansOfTransport).toBeNull()
    expect(redirect).toEqual({ redirect: OVERVIEW_ADDRESS })
  })

  it('refuses a means of transport the page does not list as missing and warns once with the journey, the page and the field', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
    const ctx = arrived({ meansOfTransport: 'Rocket' })

    const { outcome } = validated(arrivalDetailsPage, ctx)

    expect(outcome.ok).toBe(false)
    expect(outcome.errors.meansOfTransport.text).toBe(
      ctx.page.content.text.errors.meansOfTransport
    )
    expectUnlistedAnswerWarning(warn, 'meansOfTransport')
  })

  it('stores no means of transport the page does not list on save and return and warns once', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
    const ctx = arrived(
      { action: 'hub', meansOfTransport: 'Rocket' },
      { meansOfTransport: 'Road' }
    )

    validated(arrivalDetailsPage, ctx)

    expect(ctx.data.meansOfTransport).toBeNull()
    expectUnlistedAnswerWarning(warn, 'meansOfTransport')
  })

  it('lists in the journey session every answer the arrival details page stores', () => {
    const ctx = arrived({
      meansOfTransport: 'Road',
      arrivalDateAtPort: '1/1/2027',
      transportIdentification: 'AB12',
      transportDocumentReference: 'CMR-1'
    })

    validated(arrivalDetailsPage, ctx)

    expect(journeySession()).toEqual(
      expect.arrayContaining(Object.keys(ctx.data))
    )
  })

  it('needs transit countries and keeps them for road', () => {
    const ctx = arrived(
      { meansOfTransport: 'Road' },
      { transitCountries: ['France'] }
    )

    validated(arrivalDetailsPage, ctx)

    expect(ctx.data.needsTransitCountries).toBe(true)
    expect(ctx.data.transitCountries).toEqual(['France'])
  })

  it('needs no transit countries and clears them for air', () => {
    const ctx = arrived(
      { meansOfTransport: 'Air' },
      { transitCountries: ['France'] }
    )

    validated(arrivalDetailsPage, ctx)

    expect(ctx.data.needsTransitCountries).toBe(false)
    expect(ctx.data.transitCountries).toBeNull()
  })
})

describe('transit countries', () => {
  it.each(['continue', 'hub'])(
    'stores the posted countries on %s',
    (action) => {
      const ctx = contextWith({
        body: { action, transitCountries: '["France","Spain"]' }
      })

      validated(transitCountriesPage, ctx)

      expect(ctx.data.transitCountries).toEqual(['France', 'Spain'])
    }
  )

  it('lists in the journey session every answer the transit countries page stores', () => {
    const ctx = contextWith({
      body: { action: 'continue', transitCountries: '["France"]' }
    })

    validated(transitCountriesPage, ctx)

    expect(journeySession()).toEqual(
      expect.arrayContaining(Object.keys(ctx.data))
    )
  })
})

describe('transporter', () => {
  afterEach(() => vi.restoreAllMocks())

  const [firstTransporter] = realData.transporters()

  const transporterWords = { addTransporter: 'Add words' }
  const addTransporterLink = { goto: '/transporter/add', text: 'Add words' }

  const onTransporterPage = ({ body = {}, data = {} } = {}) =>
    contextWith({
      words: transporterWords,
      links: [{ goto: '/notification-hub', text: 'Hub' }, addTransporterLink],
      body,
      data
    })

  it('lists the transporters added in the notification before the snapshot ones', () => {
    const added = { id: 'added-one', name: 'Added', address: 'Here' }
    const ctx = onTransporterPage({ data: { addedTransporters: [added] } })
    const model = {}

    transporterPage.get(ctx, model)

    expect(model.transporters.map(({ id }) => id).slice(0, 2)).toEqual([
      'added-one',
      firstTransporter.id
    ])
  })

  it('offers the address the page lists for adding a transporter', () => {
    const model = {}

    transporterPage.get(onTransporterPage(), model)

    expect(model.addTransporterHref).toBe('/transporter/add')
  })

  it('stores the id and summary of the chosen transporter', () => {
    const ctx = contextWith({
      body: { action: 'continue', transporterId: firstTransporter.id }
    })

    validated(transporterPage, ctx)

    expect(ctx.data.transporterId).toBe(firstTransporter.id)
    expect(ctx.data.transporter).toEqual({
      name: firstTransporter.name,
      address: firstTransporter.address,
      approvalNumber: firstTransporter.approvalNumber,
      type: firstTransporter.type,
      status: firstTransporter.status
    })
  })

  it('carries on with none and logs nothing when no transporter is chosen', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
    const ctx = contextWith({ body: { action: 'continue' } })

    validated(transporterPage, ctx)

    expect(ctx.data.transporterId).toBeUndefined()
    expect(warn).not.toHaveBeenCalled()
  })

  it('clears an earlier choice and warns once with the journey, the page and the id when the transporter is not listed', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
    const ctx = onTransporterPage({
      body: { action: 'continue', transporterId: 'nobody' }
    })
    transporterPage.process(ctx, { transporterId: firstTransporter.id })

    validated(transporterPage, ctx)

    expect(ctx.data.transporterId).toBeNull()
    expect(ctx.data.transporter).toBeNull()
    expect(warn).toHaveBeenCalledTimes(1)
    expect(warn).toHaveBeenCalledWith(
      'Unlisted transporter ignored, none kept',
      { journeyId: 'journey-id', pageId: 'page-id', transporterId: 'nobody' }
    )
  })

  it('lists in the journey session every answer the transporter page stores', () => {
    const ctx = onTransporterPage({
      body: { action: 'continue', transporterId: firstTransporter.id }
    })
    validated(transporterPage, ctx)

    expect(journeySession()).toEqual(
      expect.arrayContaining(Object.keys(ctx.data))
    )
  })
})
