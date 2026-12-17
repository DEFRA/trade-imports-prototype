import { describe, expect, it } from 'vitest'

const { whatAreYouImportingPage } = require('./what-are-you-importing')
const { reasonForImportPage } = require('./reason-for-import')
const { consignmentDetailsPage } = require('./consignment-details')
const { OVERVIEW_ADDRESS } = require('./save-and-return')
const { loadJourney } = require('../journey-engine/loader')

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

const contextWith = ({ body = {}, data = {}, words = {} } = {}) => ({
  body,
  data,
  journey: { id: 'journey-id', basePath: '/journey-base' },
  page: {
    id: 'page-id',
    path: '/journey-base/page-id',
    content: { text: words }
  }
})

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

    expect(loadJourney('heroku-first-notification').session).toEqual(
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
