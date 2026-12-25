import { afterEach, describe, expect, it, vi } from 'vitest'
import { useFixedClock } from '../../../test-support/converted-journey-context'

const {
  whatAreYouImportingPageOf
} = require('../converted-heroku/what-are-you-importing')
const { reasonForImportPage } = require('../converted-heroku/reason-for-import')
const {
  consignmentDetailsPageOf
} = require('../converted-heroku/consignment-details')
const {
  animalIdentificationDetailsPageOf
} = require('../converted-heroku/animal-identification-details')
const {
  additionalAnimalDetailsPage
} = require('../converted-heroku/additional-animal-details')
const { arrivalDetailsPage } = require('../converted-heroku/arrival-details')
const {
  transitCountriesPage
} = require('../converted-heroku/transit-countries')
const { transporterPageOf } = require('../converted-heroku/transporter')
const { TRANSPORTER_BANNER_KEY } = require('../converted-heroku/transporters')

const transporterPage = transporterPageOf()
const whatAreYouImportingPage = whatAreYouImportingPageOf()
const consignmentDetailsPage = consignmentDetailsPageOf()
const animalIdentificationDetailsPage = animalIdentificationDetailsPageOf()
const { filled } = require('../converted-heroku/filled-text')
const commodities = require('../converted-heroku/commodities')
const realData = require('../converted-heroku/real-data')
const hooks = require('./hooks')

const uploadDocumentsPage = hooks['upload-documents']
const {
  contactAddressForConsignmentPage
} = require('./contact-address-for-consignment')
const {
  listedContactAddresses
} = require('../converted-heroku/contact-addresses')
const declarationPage = hooks.declaration
const dashboardPage = hooks.dashboard
const { declarationDate } = require('../converted-heroku/submission')
const {
  isArrivalDateWithinPickerBounds
} = require('../converted-heroku/transport')
const {
  isNotificationComplete
} = require('../converted-heroku/notification-completeness')
import {
  completeSession,
  dogSession,
  pageWordsOf,
  contextForPage,
  contextWith,
  JOURNEY_ID,
  journeySession,
  sessionWithSubmittedNotifications,
  pageAddressOf,
  withPageWords
} from '../../../test-support/heroku-first-notification-context'
import {
  expectOneLog,
  expectUnlistedAnswerWarning,
  itLeavesTheAddressDesignsOff,
  quietInfoLog,
  recordedRoutes,
  speciesIdOf
} from '../../../test-support/converted-journey-context'

const rolesAndAddressesPage = hooks['roles-and-addresses']
const reviewNotificationPage = hooks['review-notification']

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
    expect(redirect).toEqual({ redirect: pageAddressOf('notification-hub') })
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
    expect(redirect).toEqual({ redirect: pageAddressOf('notification-hub') })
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
    expect(redirect).toEqual({ redirect: pageAddressOf('notification-hub') })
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
      { id: 'ear-tag', label: 'Ear tag words', kind: 'text' },
      { id: 'passport', label: 'Passport words', kind: 'text' }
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
    expect(redirect).toEqual({ redirect: ctx.page.path })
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
    expect(redirect).toEqual({ redirect: pageAddressOf('notification-hub') })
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
    ['hub', { redirect: pageAddressOf('notification-hub') }]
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
    expectUnlistedAnswerWarning(warn, 'certificationPurpose', ctx)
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
    expect(redirect).toEqual({ redirect: pageAddressOf('notification-hub') })
  })

  it('refuses a means of transport the page does not list as missing and warns once with the journey, the page and the field', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
    const ctx = arrived({ meansOfTransport: 'Rocket' })

    const { outcome } = validated(arrivalDetailsPage, ctx)

    expect(outcome.ok).toBe(false)
    expect(outcome.errors.meansOfTransport.text).toBe(
      ctx.page.content.text.errors.meansOfTransport
    )
    expectUnlistedAnswerWarning(warn, 'meansOfTransport', ctx)
  })

  it('stores no means of transport the page does not list on save and return and warns once', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
    const ctx = arrived(
      { action: 'hub', meansOfTransport: 'Rocket' },
      { meansOfTransport: 'Road' }
    )

    validated(arrivalDetailsPage, ctx)

    expect(ctx.data.meansOfTransport).toBeNull()
    expectUnlistedAnswerWarning(warn, 'meansOfTransport', ctx)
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

  const transporterWords = pageWordsOf('transporter')

  const onTransporterPage = ({ body = {}, data = {} } = {}) =>
    contextWith({
      words: transporterWords,
      pageId: 'transporter',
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

  it('offers the address of the add a transporter page', () => {
    const model = {}

    transporterPage.get(onTransporterPage(), model)

    expect(model.addTransporterHref).toBe(pageAddressOf('transporter-add'))
  })

  it('offers each transporter the address view page for its id, returning to the transporter page', () => {
    const ctx = onTransporterPage()
    const model = {}

    transporterPage.get(ctx, model)

    expect(model.transporters[0].viewHref).toBe(
      `${pageAddressOf('address-book-view')}?addressId=${model.transporters[0].id}&return=${encodeURIComponent(ctx.page.path)}`
    )
  })

  it('shows the added transporter banner once, with the name and the page file words', () => {
    const data = {
      [TRANSPORTER_BANNER_KEY]: { kind: 'added', name: 'ACME HAULIERS' }
    }
    const model = {}

    transporterPage.get(onTransporterPage({ data }), model)
    const second = {}
    transporterPage.get(onTransporterPage({ data }), second)

    expect(model.successBanner).toBe(
      transporterWords.addedBanner.replace('{name}', 'Acme hauliers')
    )
    expect(second.successBanner).toBe('')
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
      { journeyId: JOURNEY_ID, pageId: 'transporter', transporterId: 'nobody' }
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

const documentBody = (overrides = {}) => ({
  action: 'add-another',
  documentReference: 'REF-1',
  documentType: 'itahc',
  dateOfIssue: '1/1/2026',
  attachmentFileName: 'certificate.pdf',
  ...overrides
})

const pendingDocuments = (count) =>
  Array.from({ length: count }, (_, index) => ({
    id: `doc-${index + 1}`,
    documentType: 'itahc',
    virusStatus: 'passed'
  }))

describe('upload documents', () => {
  afterEach(() => vi.restoreAllMocks())

  it('refuses a document with no reference, type, date or attachment, with the page file words', () => {
    const ctx = contextForPage('upload-documents', {
      data: {},
      body: { action: 'add-another', documentReference: '   ' }
    })
    const words = ctx.page.content.text

    const outcome = uploadDocumentsPage.validate(ctx)

    expect(outcome.ok).toBe(false)
    expect(Object.values(outcome.errors).map(({ text }) => text)).toEqual([
      words.errors.reference,
      words.errors.type,
      words.errors.dateMissing,
      words.errors.attachment
    ])
  })

  it('refuses a date that is not real', () => {
    const ctx = contextForPage('upload-documents', {
      data: {},
      body: documentBody({ dateOfIssue: '31/2/2026' })
    })

    const outcome = uploadDocumentsPage.validate(ctx)

    expect(outcome.errors.dateOfIssue.text).toBe(
      ctx.page.content.text.errors.dateInvalid
    )
  })

  it('refuses a document type the page does not list, stores nothing and warns once', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
    const ctx = contextForPage('upload-documents', {
      data: {},
      body: documentBody({ documentType: 'not-listed' })
    })

    const { outcome } = validated(uploadDocumentsPage, ctx)

    expect(outcome.ok).toBe(false)
    expect(outcome.errors.documentType.text).toBe(
      ctx.page.content.text.errors.type
    )
    expect(ctx.data.uploadedDocuments).toBeUndefined()
    expectUnlistedAnswerWarning(warn, 'documentType', ctx)
  })

  it('leaves a session with no documents without a list of documents when the page renders', () => {
    const ctx = contextForPage('upload-documents', { data: {} })
    const model = {}

    uploadDocumentsPage.get(ctx, model)

    expect(model.documents).toEqual([])
    expect('uploadedDocuments' in ctx.data).toBe(false)
  })

  it('refuses a sixteenth document with the limit error and stores nothing', () => {
    const ctx = contextForPage('upload-documents', {
      data: { uploadedDocuments: pendingDocuments(15) },
      body: documentBody()
    })

    const { outcome } = validated(uploadDocumentsPage, ctx)

    expect(outcome.ok).toBe(false)
    expect(outcome.errors.attachment.text).toBe(
      ctx.page.content.text.errors.limit.replace('{limit}', '15')
    )
    expect(ctx.data.uploadedDocuments).toHaveLength(15)
  })

  it('adds a document that is being scanned and stays on the page', () => {
    const ctx = contextForPage('upload-documents', {
      data: {},
      body: documentBody()
    })

    const { redirect } = validated(uploadDocumentsPage, ctx)

    expect(ctx.data.uploadedDocuments).toHaveLength(1)
    expect(ctx.data.uploadedDocuments[0]).toMatchObject({
      documentReference: 'REF-1',
      documentType: 'itahc',
      virusStatus: 'uploading'
    })
    expect(redirect).toEqual({ redirect: ctx.page.path })
  })

  it('saves a document entered when save and return is pressed, then returns to the overview', () => {
    const ctx = contextForPage('upload-documents', {
      data: {},
      body: documentBody({ action: 'hub' })
    })

    const { redirect } = validated(uploadDocumentsPage, ctx)

    expect(ctx.data.uploadedDocuments).toHaveLength(1)
    expect(redirect).toEqual({ redirect: pageAddressOf('notification-hub') })
  })

  it('continues with nothing entered', () => {
    const ctx = contextForPage('upload-documents', {
      data: {},
      body: { action: 'continue' }
    })

    expect(uploadDocumentsPage.validate(ctx).ok).toBe(true)
  })

  it('refuses a partly entered document on continue, with an error for each missing answer', () => {
    const ctx = contextForPage('upload-documents', {
      data: {},
      body: { action: 'continue', documentReference: 'REF-1' }
    })
    const words = ctx.page.content.text

    const outcome = uploadDocumentsPage.validate(ctx)

    expect(outcome.ok).toBe(false)
    expect(
      Object.fromEntries(
        Object.entries(outcome.errors).map(([field, { text }]) => [field, text])
      )
    ).toEqual({
      documentType: words.errors.type,
      dateOfIssue: words.errors.dateMissing,
      attachment: words.errors.attachment
    })
  })

  it('removes the document the button names', () => {
    const data = completeSession()
    const [{ id }] = data.uploadedDocuments
    const ctx = contextForPage('upload-documents', {
      data,
      body: { action: `remove:${id}` }
    })

    validated(uploadDocumentsPage, ctx)

    expect(
      ctx.data.uploadedDocuments.map((document) => document.id)
    ).not.toContain(id)
  })

  it('ignores the removal of an unknown document and warns once with the journey, the page and the document', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
    const data = completeSession()
    const ctx = contextForPage('upload-documents', {
      data,
      body: { action: 'remove:no-such-document' }
    })

    validated(uploadDocumentsPage, ctx)

    expect(ctx.data.uploadedDocuments).toHaveLength(1)
    expect(warn).toHaveBeenCalledTimes(1)
    expect(warn).toHaveBeenCalledWith(
      'Unknown document removal ignored, nothing removed',
      {
        journeyId: JOURNEY_ID,
        pageId: 'upload-documents',
        documentId: 'no-such-document'
      }
    )
  })

  it('lists the attachment requirements with the limit filled in', () => {
    const ctx = contextForPage('upload-documents')
    const model = {}

    uploadDocumentsPage.get(ctx, model)

    expect(model.attachmentRequirements).toEqual(
      ctx.page.content.text.attachment.requirements.map((requirement) =>
        requirement.replace('{limit}', '15')
      )
    )
  })

  describe('the virus check route', () => {
    const registeredRoute = () => {
      const { router, registered } = recordedRoutes()
      const ctx = contextForPage('upload-documents')
      uploadDocumentsPage.routes(router, ctx.journey)
      const model = {}
      uploadDocumentsPage.get(ctx, model)
      return { registered, model }
    }

    const checkOf = (handler, { data, documentId }) => {
      let sent
      handler(
        { session: { data }, params: { documentId } },
        { json: (body) => (sent = body) }
      )
      return sent
    }

    it('is the address the page gives its script, with the document id', () => {
      const { registered, model } = registeredRoute()

      expect([...registered.keys()]).toEqual([
        `POST ${model.virusCheckAddress}/:documentId`
      ])
    })

    it('marks a known document as passed', () => {
      const { registered, model } = registeredRoute()
      const data = {
        uploadedDocuments: [{ id: 'doc-1', virusStatus: 'uploading' }]
      }

      const sent = checkOf(
        registered.get(`POST ${model.virusCheckAddress}/:documentId`),
        {
          data,
          documentId: 'doc-1'
        }
      )

      expect(sent).toEqual({ virusStatus: 'passed' })
      expect(data.uploadedDocuments[0].virusStatus).toBe('passed')
    })

    it('gives no status to an unknown document and warns once with the journey and the document', () => {
      const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
      const { registered, model } = registeredRoute()

      const sent = checkOf(
        registered.get(`POST ${model.virusCheckAddress}/:documentId`),
        {
          data: { uploadedDocuments: [] },
          documentId: 'no-such-document'
        }
      )

      expect(sent).toEqual({ virusStatus: null })
      expect(warn).toHaveBeenCalledTimes(1)
      expect(warn).toHaveBeenCalledWith(
        'Virus check for an unknown document, no status given',
        { journeyId: JOURNEY_ID, documentId: 'no-such-document' }
      )
    })
  })
})

describe('roles and addresses', () => {
  useFixedClock()
  afterEach(() => vi.restoreAllMocks())

  it('records an incomplete notification on continue', () => {
    const ctx = contextForPage('roles-and-addresses', {
      data: {},
      body: { action: 'continue' }
    })

    validated(rolesAndAddressesPage, ctx)

    expect(ctx.data.notificationComplete).toBe(false)
  })

  it('records a complete notification on continue', () => {
    const ctx = contextForPage('roles-and-addresses', {
      body: { action: 'continue' }
    })

    validated(rolesAndAddressesPage, ctx)

    expect(ctx.data.notificationComplete).toBe(true)
  })

  describe('for a notification complete in every part but the animal identifiers', () => {
    const sessionWithAnUnidentifiedSpecies = () => {
      const data = completeSession()
      const beesSpeciesId = speciesIdOf('bees')
      commodities.chooseSpecies(data, [...data.selectedSpecies, beesSpeciesId])
      data.numberOfAnimals[beesSpeciesId] = '1'
      data.animalIdentifiers = {}
      return data
    }

    it('is incomplete while a species that needs identifying has no identifier', () => {
      const ctx = contextForPage('roles-and-addresses', {
        data: sessionWithAnUnidentifiedSpecies()
      })

      expect(isNotificationComplete(ctx, { asksForContactAddress: true })).toBe(
        false
      )
    })

    it('is complete once that species has an identifier', () => {
      const data = sessionWithAnUnidentifiedSpecies()
      data.animalIdentifiers = completeSession().animalIdentifiers
      const ctx = contextForPage('roles-and-addresses', { data })

      expect(isNotificationComplete(ctx, { asksForContactAddress: true })).toBe(
        true
      )
    })
  })

  describe('the sections it lists', () => {
    const sectionsOf = (data) => {
      const ctx = contextForPage('roles-and-addresses', { data })
      const model = {}
      rolesAndAddressesPage.get(ctx, model)
      return { sections: model.sections, words: ctx.page.content.text }
    }

    it('are, for cattle, the addresses and the CPH number, each headed by the page file', () => {
      const { sections, words } = sectionsOf(completeSession())

      expect(sections.map(({ id, heading }) => ({ id, heading }))).toEqual(
        [
          'place-of-origin',
          'consignor-or-exporter',
          'consignee',
          'importer',
          'place-of-destination',
          'cph'
        ].map((id) => ({ id, heading: words.sections[id].heading }))
      )
    })

    it('include, for a dog, the permanent address with its hint list from the page file', () => {
      const { sections, words } = sectionsOf(dogSession())

      expect(
        sections.find(({ id }) => id === 'permanent-address')
      ).toMatchObject({
        heading: words.sections['permanent-address'].heading,
        hint: words.sections['permanent-address'].hint,
        hintList: words.sections['permanent-address'].hintList
      })
    })

    it('offer to copy an address from the place of origin or the consignee once one is chosen', () => {
      const data = completeSession()
      delete data.consignorAddress
      delete data.importerAddress
      delete data.placeOfDestinationAddress

      const { sections } = sectionsOf(data)

      expect(sections.map(({ copyAction }) => copyAction)).toEqual([
        undefined,
        'same-as-place-of-origin:consignor-or-exporter',
        undefined,
        'same-as-consignee:importer',
        'same-as-consignee:place-of-destination',
        undefined
      ])
    })

    it('offer no copy while neither the place of origin nor the consignee is chosen', () => {
      const data = completeSession()
      for (const key of [
        'placeOfOriginAddress',
        'consigneeAddress',
        'consignorAddress',
        'importerAddress',
        'placeOfDestinationAddress'
      ]) {
        delete data[key]
      }

      const { sections } = sectionsOf(data)

      expect(sections.map(({ copyAction }) => copyAction)).toEqual([
        undefined,
        undefined,
        undefined,
        undefined,
        undefined,
        undefined
      ])
    })
  })

  it('refuses a same-as action with nothing to copy and warns once with the journey, the page and the section', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
    const ctx = contextForPage('roles-and-addresses', {
      data: {},
      body: { action: 'same-as-consignee:importer' }
    })

    validated(rolesAndAddressesPage, ctx)

    expect(ctx.data.importerAddress).toBeUndefined()
    expect(warn).toHaveBeenCalledTimes(1)
    expect(warn).toHaveBeenCalledWith(
      'Same-as action refused, nothing copied',
      {
        journeyId: JOURNEY_ID,
        pageId: 'roles-and-addresses',
        sectionId: 'importer'
      }
    )
  })

  it('copies the source address and its id into the section', () => {
    const data = completeSession()
    delete data.importerAddress
    delete data.importerAddressId
    const ctx = contextForPage('roles-and-addresses', {
      data,
      body: { action: 'same-as-consignee:importer' }
    })

    validated(rolesAndAddressesPage, ctx)

    expect(ctx.data.importerAddress).toEqual(data.consigneeAddress)
    expect(ctx.data.importerAddressId).toBe(data.consigneeAddressId)
  })
})

describe('contact address for consignment', () => {
  afterEach(() => vi.restoreAllMocks())

  const choiceOf = (ctx) => {
    const model = {}
    contactAddressForConsignmentPage.get(ctx, model)
    return model
  }

  it('refuses no choice with the page file words', () => {
    const ctx = contextForPage('contact-address-for-consignment', { data: {} })

    const outcome = contactAddressForConsignmentPage.validate(ctx)

    expect(outcome.errors.contactAddressId.text).toBe(
      ctx.page.content.text.errors.contactAddress
    )
  })

  it('refuses an address the page does not list, keeps the address chosen and warns once', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
    const ctx = contextForPage('contact-address-for-consignment', {
      data: { contactAddressId: 'chosen-earlier' },
      body: { contactAddressId: 'not-listed' }
    })

    const { outcome } = validated(contactAddressForConsignmentPage, ctx)

    expect(outcome.ok).toBe(false)
    expect(outcome.errors.contactAddressId.text).toBe(
      ctx.page.content.text.errors.contactAddress
    )
    expect(ctx.data.contactAddressId).toBe('chosen-earlier')
    expectUnlistedAnswerWarning(warn, 'contactAddressId', ctx)
  })

  it('stores the chosen address and its lines', () => {
    const ctx = contextForPage('contact-address-for-consignment', { data: {} })
    const [{ value: chosenId }] = choiceOf(ctx).contactAddressItems
    const chosen = listedContactAddresses(ctx.data).find(
      ({ id }) => id === chosenId
    )
    ctx.body = { contactAddressId: chosenId }

    const { outcome } = validated(contactAddressForConsignmentPage, ctx)

    expect(outcome.ok).toBe(true)
    expect(ctx.data.contactAddressId).toBe(chosenId)
    expect(ctx.data.contactAddress).toBe(
      [chosen.name, ...chosen.addressLines, chosen.country].join('\n')
    )
  })

  it('lists a branch address added to the address book before the committed contact addresses', () => {
    const committedIds = listedContactAddresses({}).map(({ id }) => id)
    const ctx = contextForPage('contact-address-for-consignment', {
      data: {
        addressBookAddedAddresses: [
          {
            id: 'added-branch',
            name: 'Added Branch Ltd',
            addressLines: ['1 Branch Lane', 'Leeds'],
            country: 'England',
            type: 'branch-address'
          }
        ]
      }
    })

    const { contactAddressItems } = choiceOf(ctx)

    expect(contactAddressItems[0]).toEqual({
      value: 'added-branch',
      text: 'Added Branch Ltd',
      hint: { text: '1 Branch Lane, Leeds' },
      checked: false
    })
    expect(contactAddressItems.slice(1).map(({ value }) => value)).toEqual(
      committedIds
    )
  })

  it('links to add a branch address on the add details page, returning to the contact address', () => {
    const ctx = contextForPage('contact-address-for-consignment', { data: {} })

    expect(choiceOf(ctx).addAddressHref).toBe(
      `${pageAddressOf('address-book-lookup')}?from=contact-address`
    )
  })

  it('shows the added address banner once with the name', () => {
    const data = { contactAddressSuccessMessage: 'Branch Ltd' }
    const ctx = contextForPage('contact-address-for-consignment', { data })

    expect(choiceOf(ctx).addedMessage).toBe(
      filled(ctx.page.content.text.addedBanner, { name: 'Branch Ltd' })
    )
    expect(choiceOf(ctx).addedMessage).toBe('')
  })
})

describe('review notification', () => {
  useFixedClock()

  const cardsOf = (ctx) => {
    const model = {}
    reviewNotificationPage.get(ctx, model)
    return model.sections.flatMap(({ cards }) => cards)
  }

  const valueOfRow = (card, key) =>
    card.rows.find((row) => row.key === key).value

  const withOptionText = (options, value, text) =>
    options.map((option) =>
      option.value === value ? { ...option, text } : option
    )

  it('shows the option text of the owning page file for the reason, the purpose and the means of transport', () => {
    const ctx = withPageWords(
      withPageWords(
        contextForPage('review-notification'),
        'reason-for-import',
        (words) => ({
          ...words,
          reasons: withOptionText(
            words.reasons,
            'Internal market',
            'Reason option text'
          ),
          internalMarket: {
            ...words.internalMarket,
            purposes: withOptionText(
              words.internalMarket.purposes,
              'Breeding',
              'Purpose option text'
            )
          }
        })
      ),
      'arrival-details',
      (words) => ({
        ...words,
        meansOfTransport: {
          ...words.meansOfTransport,
          options: withOptionText(
            words.meansOfTransport.options,
            'Road',
            'Means option text'
          )
        }
      })
    )
    const words = ctx.page.content.text
    const cards = cardsOf(ctx)
    const cardById = (id) => cards.find((card) => card.id === id)

    expect([
      valueOfRow(cardById('review-import-reason'), words.importReason.reason),
      valueOfRow(cardById('review-import-reason'), words.importReason.purpose),
      valueOfRow(
        cardById('review-arrival-details'),
        words.arrival.meansOfTransport
      )
    ]).toEqual([
      'Reason option text',
      'Purpose option text',
      'Means option text'
    ])
  })

  describe('the transport section', () => {
    const transportCardIdsAfterChoosing = (meansOfTransport) => {
      const data = completeSession()
      validated(
        arrivalDetailsPage,
        contextForPage('arrival-details', {
          data,
          body: { action: 'continue', meansOfTransport }
        })
      )
      const model = {}
      reviewNotificationPage.get(
        contextForPage('review-notification', { data }),
        model
      )
      return model.sections
        .find(({ id }) => id === 'transport')
        .cards.map(({ id }) => id)
    }

    it('has a transit countries card for rail', () => {
      expect(transportCardIdsAfterChoosing('Rail')).toEqual([
        'review-arrival-details',
        'review-transit-countries',
        'review-transport-details'
      ])
    })

    it('has no transit countries card for air', () => {
      expect(transportCardIdsAfterChoosing('Air')).toEqual([
        'review-arrival-details',
        'review-transport-details'
      ])
    })
  })

  it('shows the country the page file gives the transporter approval number prefix', () => {
    const data = completeSession()
    data.transporter.approvalNumber = 'UK/1234/56'
    const ctx = contextForPage('review-notification', { data })
    const words = ctx.page.content.text

    const transporterCard = cardsOf(ctx).find(
      ({ id }) => id === 'review-transport-details'
    )

    expect(valueOfRow(transporterCard, words.transporter.country)).toBe(
      words.transporter.countries.UK
    )
  })

  it('gives each species that needs identifying and has no identifier the page file error for at least 1 identifier', () => {
    const data = completeSession()
    const speciesIds = [data.selectedSpecies[0], speciesIdOf('dog')]
    commodities.chooseSpecies(data, speciesIds)
    data.numberOfAnimals = Object.fromEntries(
      speciesIds.map((speciesId) => [speciesId, '1'])
    )
    data.animalIdentifiers = {}
    const ctx = contextForPage('review-notification', { data })
    const words = ctx.page.content.text

    const speciesCards = cardsOf(ctx).filter(({ kind }) => kind === 'species')

    expect(speciesCards.map(({ errorMessage }) => errorMessage)).toEqual(
      speciesIds.map((speciesId) =>
        words.species.errors.identifier.replace(
          '{species}',
          commodities.speciesMatchOf(speciesId).species.label.toLowerCase()
        )
      )
    )
  })

  it('lists a card for each section of a complete notification and refuses nothing', () => {
    const ctx = contextForPage('review-notification', {
      body: { action: 'continue' }
    })
    const model = {}

    reviewNotificationPage.get(ctx, model)

    expect(model.sections.map(({ id }) => id)).toEqual([
      'about',
      'goods',
      'transport',
      'documents',
      'addresses',
      'contact'
    ])
    expect(model.errorList).toEqual([])
    expect(reviewNotificationPage.validate(ctx).ok).toBe(true)
  })

  it('refuses an incomplete notification, naming each incomplete section by its link', () => {
    const ctx = contextForPage('review-notification', {
      data: {},
      body: { action: 'continue' }
    })

    const outcome = reviewNotificationPage.validate(ctx)

    expect(outcome.ok).toBe(false)
    expect(Object.keys(outcome.errors)).toEqual([
      '#review-import-details',
      '#review-animal-details',
      '#review-import-reason',
      '#review-commodity-details',
      '#review-additional-animal-details',
      '#review-arrival-details',
      '#review-transport-details',
      '#review-roles-and-addresses',
      '#review-contact-address'
    ])
  })

  it('refuses a notification with one incomplete section and names only that section', () => {
    const data = completeSession()
    delete data.transporter
    const ctx = contextForPage('review-notification', {
      data,
      body: { action: 'continue' }
    })

    const outcome = reviewNotificationPage.validate(ctx)

    expect(outcome.ok).toBe(false)
    expect(Object.keys(outcome.errors)).toEqual(['#review-transport-details'])
  })
})

describe('declaration', () => {
  useFixedClock()
  afterEach(() => vi.restoreAllMocks())

  const reference = 'DRAFT.IMP.2026.1'

  const declaredContext = (documents) => {
    const data = completeSession()
    data.notificationReference = reference
    data.notificationStatus = 'Draft'
    data.uploadedDocuments = documents
    data.draftNotifications = [{ reference }, { reference: 'DRAFT.IMP.2026.2' }]
    return contextForPage('declaration', {
      data,
      body: { declarationConfirmed: 'yes' }
    })
  }

  const itahc = { id: 'doc-1', documentType: 'itahc', virusStatus: 'passed' }

  it('refuses an unticked declaration with the page file words', () => {
    const ctx = contextForPage('declaration')

    const outcome = declarationPage.validate(ctx)

    expect(outcome.errors.declarationConfirmed.text).toBe(
      ctx.page.content.text.errors.declarationConfirmed
    )
  })

  it('submits the notification, clears the draft status and the draft with the reference, and logs the submission', () => {
    const info = quietInfoLog()
    const ctx = declaredContext([itahc])

    validated(declarationPage, ctx)

    expect(ctx.data.notificationStatus).toBeUndefined()
    expect(ctx.data.submittedNotifications).toHaveLength(1)
    expect(ctx.data.submittedNotifications[0].reference).toBe(reference)
    expect(ctx.data.draftNotifications).toEqual([
      { reference: 'DRAFT.IMP.2026.2' }
    ])
    expect(info).toHaveBeenCalledWith(
      'Notification submitted',
      expect.objectContaining({
        journeyId: JOURNEY_ID,
        notificationReference: reference
      })
    )
  })

  it('submits as submitted when an ITAHC is attached', () => {
    quietInfoLog()
    const ctx = declaredContext([itahc])

    validated(declarationPage, ctx)

    expect(ctx.data.submittedNotifications[0].statusText).toBe(
      ctx.page.content.text.record.statusSubmitted
    )
  })

  it('submits as action required when no ITAHC is attached', () => {
    quietInfoLog()
    const ctx = declaredContext([])

    validated(declarationPage, ctx)

    expect(ctx.data.submittedNotifications[0].statusText).toBe(
      ctx.page.content.text.record.statusActionRequired
    )
  })

  it('records the arrival date as day, month name and year', () => {
    quietInfoLog()
    const ctx = declaredContext([itahc])
    ctx.data.arrivalDateAtPort = '16/6/2027'

    validated(declarationPage, ctx)

    expect(ctx.data.submittedNotifications[0].arrivalDate).toBe('16 June 2027')
  })

  it('writes the date as day, month name and year', () => {
    expect(declarationDate(new Date(2026, 2, 7))).toBe('7 March 2026')
  })
})

describe('notification submitted', () => {
  const followUpsListedFor = (documents) => {
    const data = completeSession()
    data.uploadedDocuments = documents
    const ctx = contextForPage('notification-submitted', { data })
    const model = {}
    hooks['notification-submitted'].get(ctx, model)
    return { model, words: ctx.page.content.text }
  }

  it('lists no follow-up when an ITAHC is attached', () => {
    const { model } = followUpsListedFor([
      { id: 'doc-1', documentType: 'itahc', virusStatus: 'passed' }
    ])

    expect(model.outstandingFollowUps).toEqual([])
  })

  it('lists the certificate follow-up, in the page file words, when no document is attached', () => {
    const { model, words } = followUpsListedFor([])

    expect(model.outstandingFollowUps).toEqual([
      words.followUps.attachCertificate
    ])
  })
})

describe('notification submitted dashboard link', () => {
  it('puts the dashboard page and the start of a new notification in the model', () => {
    const ctx = contextForPage('notification-submitted')
    const model = {}

    hooks['notification-submitted'].get(ctx, model)

    expect(model.dashboardAddress).toBe(pageAddressOf('dashboard'))
    expect(model.startNotificationAddress).toBe(`${ctx.journey.basePath}/start`)
  })
})

describe('notification hub', () => {
  const hubOf = (data) => {
    const ctx = contextForPage('notification-hub', { data })
    const model = {}
    hooks['notification-hub'].get(ctx, model)
    return { model, words: ctx.page.content.text }
  }
  const tasksOf = (model) => model.sections.flatMap(({ items }) => items)
  const taskTextsOf = (model) => tasksOf(model).map(({ text }) => text)

  it('lists the six sections in order, with the titles of the page file', () => {
    const { model, words } = hubOf(completeSession())

    expect(model.sections.map(({ title }) => title)).toEqual(
      Object.values(words.sections).map(({ title }) => title)
    )
  })

  it('links each task to the address of its page', () => {
    const { model, words } = hubOf(completeSession())

    const arrivalTask = tasksOf(model).find(
      ({ text }) => text === words.sections.transport.tasks.arrival
    )
    expect(arrivalTask.href).toBe(pageAddressOf('arrival-details'))
  })

  it('tags every task of the preview session complete, with the words of the page file', () => {
    const { model, words } = hubOf(completeSession())

    const tags = tasksOf(model).map(({ status }) => status.text)
    expect(new Set(tags)).toEqual(new Set([words.status.complete]))
  })

  it('tags a task to do when its part is empty, with the words of the page file', () => {
    const { model, words } = hubOf({ ...completeSession(), transporter: null })

    const transportTask = tasksOf(model).find(
      ({ text }) => text === words.sections.transport.tasks.transporter
    )
    expect(transportTask.status).toEqual({
      text: words.status.todo,
      class: 'govuk-tag--blue'
    })
  })

  it('gives the consignment addresses task its hint', () => {
    const { model, words } = hubOf(completeSession())

    const addressesTask = tasksOf(model).find(
      ({ text }) => text === words.sections.addresses.tasks.rolesAndAddresses
    )
    expect(addressesTask.hint).toBe(words.hints.rolesAndAddresses)
  })

  it('shows the totals of animals and packages as text', () => {
    const data = completeSession()
    data.numberOfPackages = { [data.selectedSpecies[0]]: '4' }

    const { model } = hubOf(data)

    expect(model.animalsTotal).toBe('2')
    expect(model.packagesTotal).toBe('4')
  })

  it('offers the review and the dashboard at the addresses of their pages', () => {
    const { model } = hubOf(completeSession())

    expect(model.primaryAction.href).toBe(pageAddressOf('review-notification'))
    expect(model.secondaryAction.href).toBe(pageAddressOf('dashboard'))
  })

  it('shows the identification task for a species that needs identification and not for one that does not', () => {
    const withCattle = hubOf(completeSession())
    const bees = completeSession()
    commodities.chooseSpecies(bees, [speciesIdOf('bees')])
    const withBees = hubOf(bees)

    const { identification } = withCattle.words.sections.goods.tasks
    expect(taskTextsOf(withCattle.model)).toContain(identification)
    expect(taskTextsOf(withBees.model)).not.toContain(identification)
  })

  it('shows the transit countries task when the transport needs them and not otherwise', () => {
    const rail = hubOf({ ...completeSession(), needsTransitCountries: true })
    const air = hubOf({ ...completeSession(), needsTransitCountries: false })

    const { transitCountries } = rail.words.sections.transport.tasks
    expect(taskTextsOf(rail.model)).toContain(transitCountries)
    expect(taskTextsOf(air.model)).not.toContain(transitCountries)
  })
})

describe('dashboard', () => {
  useFixedClock()
  afterEach(() => vi.restoreAllMocks())

  const dashboardOf = (data, query = {}) => {
    const ctx = contextForPage('dashboard', { data })
    const model = {}
    dashboardPage.get({ ...ctx, query }, model)
    return model
  }

  it('opens this journey’s review of a notification submitted in the session, naming it by its submitted id', () => {
    quietInfoLog()
    const model = dashboardOf(sessionWithSubmittedNotifications(1))

    const [submitted] = model.notifications
    expect(submitted.viewHref).toBe(
      `${pageAddressOf('review-notification')}?submitted=${encodeURIComponent(submitted.id)}`
    )
  })

  it('opens the review whatever the View link of the card says', () => {
    quietInfoLog()
    const ctx = withPageWords(
      contextForPage('dashboard', {
        data: sessionWithSubmittedNotifications(1)
      }),
      'dashboard',
      (words) => ({ ...words, card: { ...words.card, view: 'Open' } })
    )
    const model = {}

    dashboardPage.get(ctx, model)

    expect(model.notifications[0].viewHref).toBe(
      `${pageAddressOf('review-notification')}?submitted=${encodeURIComponent(model.notifications[0].id)}`
    )
  })

  it('gives an example notification no view address of its own and warns once for each with its reference', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})

    const model = dashboardOf({})

    expect(model.notifications.map(({ viewHref }) => viewHref)).toEqual([
      '#',
      '#'
    ])
    expect(warn).toHaveBeenCalledTimes(2)
    expect(warn).toHaveBeenCalledWith(
      'Notification has no id, its View link goes nowhere',
      { reference: model.notifications[0].reference }
    )
  })

  it('marks the sort the query chose', () => {
    const model = dashboardOf({}, { sort: 'oldest' })

    expect(model.sortItems.filter(({ selected }) => selected)).toEqual([
      { value: 'oldest', text: 'Oldest first', selected: true }
    ])
  })

  describe('paging', () => {
    const words = pageWordsOf('dashboard')
    const address = pageAddressOf('dashboard')
    const pagedDashboardOf = (submittedCount, query) => {
      quietInfoLog()
      vi.spyOn(console, 'warn').mockImplementation(() => {})
      return dashboardOf(
        sessionWithSubmittedNotifications(submittedCount),
        query
      )
    }

    it('says how many notifications it lists and offers no pagination while they fit one page', () => {
      const model = pagedDashboardOf(0)

      expect(model.resultsText).toBe(
        filled(words.results.some, { start: 1, end: 2, total: 2 })
      )
      expect(model.pagination).toEqual({
        items: null,
        next: null,
        previous: null
      })
    })

    it('pages the last three of nine submitted notifications onto page 2 with Previous, 1 and 2', () => {
      const model = pagedDashboardOf(9, { page: '2' })

      expect(model.notifications).toHaveLength(3)
      expect(model.resultsText).toBe(
        filled(words.results.some, { start: 9, end: 11, total: 11 })
      )
      expect(model.pagination).toEqual({
        items: [
          { number: '1', href: address, current: false },
          { number: '2', href: `${address}?page=2`, current: true }
        ],
        next: null,
        previous: { href: address, text: words.pagination.previous }
      })
    })

    it.each([
      ['0', 1],
      ['abc', 1],
      ['9', 2]
    ])('shows page %s as page %i', (requested, shown) => {
      const model = pagedDashboardOf(9, { page: requested })

      expect(model.pagination.items.find(({ current }) => current).number).toBe(
        String(shown)
      )
    })
  })
})

describe('reviewing a notification submitted in the session', () => {
  useFixedClock()
  afterEach(() => vi.restoreAllMocks())

  const submittedReviewContext = (data, submittedId) =>
    contextForPage('review-notification', {
      data,
      query: { submitted: submittedId }
    })

  it('shows the requested submitted notification’s answers read only under the page heading, with no record header, going back to the dashboard and leaving the session as it was', () => {
    quietInfoLog()
    const data = sessionWithSubmittedNotifications(2)
    const [otherSubmitted, requested] = data.submittedNotifications
    otherSubmitted.snapshot.countryOfOrigin = 'Germany'
    requested.snapshot.countryOfOrigin = 'Spain'
    Object.assign(data, {
      notificationReference: 'GBN-OWN-1',
      countryOfOrigin: 'Italy'
    })
    const sessionBefore = structuredClone(data)
    const ctx = submittedReviewContext(data, requested.id)
    const words = pageWordsOf('review-notification')
    const model = {}

    expect(reviewNotificationPage.load(ctx)).toBeUndefined()
    reviewNotificationPage.get(ctx, model)

    const countryOfOriginRows = model.sections
      .flatMap(({ cards }) => cards)
      .flatMap(({ rows = [] }) => rows)
      .filter(({ key }) => key === words.origin.countryOfOrigin)
    expect(countryOfOriginRows.map(({ value }) => value)).toEqual(['Spain'])
    expect(model.heading).toBe(words.heading)
    expect(model.readOnly).toBe(true)
    expect(model.recordHeader).toBeUndefined()
    expect(model.backLink).toBe(pageAddressOf('dashboard'))
    expect(
      model.sections
        .flatMap(({ cards }) => cards)
        .every(({ change }) => !change)
    ).toBe(true)
    expect(data).toEqual(sessionBefore)
  })

  it('redirects an unknown submitted id to the dashboard, warning once with the submitted id', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
    const ctx = submittedReviewContext({}, 'submitted-0')

    expect(reviewNotificationPage.load(ctx)).toEqual({
      redirect: pageAddressOf('dashboard')
    })
    expectOneLog(
      warn,
      'Notification not found, redirected to the dashboard',
      { submittedId: 'submitted-0' },
      ctx
    )
  })
})

describe('the preview session', () => {
  useFixedClock()

  it('holds an arrival date the picker offers', () => {
    expect(
      isArrivalDateWithinPickerBounds(completeSession().arrivalDateAtPort)
    ).toBe(true)
  })
})

describe('the address designs in the Heroku first notification', () => {
  itLeavesTheAddressDesignsOff(JOURNEY_ID, hooks)
})
