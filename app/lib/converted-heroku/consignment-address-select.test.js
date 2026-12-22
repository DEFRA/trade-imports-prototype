import { afterEach, describe, expect, it, vi } from 'vitest'
import {
  expectOneLog,
  expectUnlistedAnswerWarning,
  journeyContext
} from '../../../test-support/converted-journey-context'
import {
  completeSession,
  contextForPage,
  pageAddressOf,
  pageWordsOf
} from '../../../test-support/heroku-first-notification-context'

const {
  consignmentAddressSelectPageOf
} = require('./consignment-address-select')

const consignmentAddressSelectPage = consignmentAddressSelectPageOf()
const realData = require('./real-data')
const { pickerAddressOfSection } = require('./picker-address')

const consignorParty = () =>
  realData.parties().find(({ types }) => types.includes('consignor'))

const consigneeOnlyParty = () =>
  realData
    .parties()
    .find(
      ({ types }) =>
        types.includes('consignee') &&
        !types.some((type) =>
          ['consignor', 'consignor-or-exporter', 'exporter'].includes(type)
        )
    )

const openedFor = (section, data = completeSession()) => {
  const ctx = contextForPage('consignment-address-select', {
    data,
    query: { section }
  })
  const model = {}
  consignmentAddressSelectPage.get(ctx, model)
  return model
}

describe('consignment address select', () => {
  afterEach(() => vi.restoreAllMocks())

  it('lists a session address book addition of the section type before the snapshot parties, and leaves out a party of another type', () => {
    const data = completeSession()
    data.addressBookAddedAddresses = [
      {
        id: 'added-1',
        name: 'Added Farm',
        types: ['consignor'],
        addressLines: ['1 Lane'],
        country: 'France'
      }
    ]

    const ids = openedFor('consignor-or-exporter', data).addresses.map(
      ({ id }) => id
    )

    expect(ids[0]).toBe('added-1')
    expect(ids).toContain(consignorParty().id)
    expect(ids).not.toContain(consigneeOnlyParty().id)
  })

  it('adds an address through the address details, returning to the section', () => {
    const { addAddressHref } = openedFor('consignee')

    expect(addAddressHref).toBe(
      `${pageAddressOf('address-book-lookup')}?from=consignee`
    )
  })

  it('shows the heading and hint the roles and addresses page file gives the section', () => {
    const { sectionHeading, sectionHint } = openedFor('consignee')

    const words = pageWordsOf('roles-and-addresses').sections.consignee
    expect(sectionHeading).toBe(words.heading)
    expect(sectionHint).toBe(words.hint)
  })

  it('stores the name, lines, country and id of the listed address and goes to roles and addresses', () => {
    const party = consignorParty()
    const data = completeSession()
    const ctx = contextForPage('consignment-address-select', {
      data,
      query: { section: 'consignor-or-exporter' },
      body: { addressId: party.id }
    })

    const outcome = consignmentAddressSelectPage.validate(ctx)
    const next = consignmentAddressSelectPage.process(ctx, outcome.value)

    expect(data.consignorAddressId).toBe(party.id)
    expect(data.consignorAddress).toEqual({
      name: party.name,
      addressLines: party.addressLines,
      country: party.country
    })
    expect(next).toEqual({ redirect: pageAddressOf('roles-and-addresses') })
  })

  it('stores nothing and warns once for an address the picker does not list', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
    const data = completeSession()
    const before = structuredClone(data)
    const ctx = contextForPage('consignment-address-select', {
      data,
      query: { section: 'consignee' },
      body: { addressId: 'not-listed' }
    })

    const outcome = consignmentAddressSelectPage.validate(ctx)
    consignmentAddressSelectPage.process(ctx, outcome.value)

    expect(data).toEqual(before)
    expectUnlistedAnswerWarning(warn, 'addressId', ctx)
  })

  it('stores nothing and warns nothing when no address is chosen', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
    const data = completeSession()
    const before = structuredClone(data)
    const ctx = contextForPage('consignment-address-select', {
      data,
      query: { section: 'consignee' }
    })

    const outcome = consignmentAddressSelectPage.validate(ctx)
    consignmentAddressSelectPage.process(ctx, outcome.value)

    expect(data).toEqual(before)
    expect(warn).not.toHaveBeenCalled()
  })

  it('redirects to roles and addresses and warns once for a section the page does not list', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
    const ctx = contextForPage('consignment-address-select', {
      query: { section: 'cph' }
    })

    const result = consignmentAddressSelectPage.load(ctx)

    expect(result).toEqual({ redirect: pageAddressOf('roles-and-addresses') })
    expectOneLog(
      warn,
      'Address section not found, redirected',
      { sectionId: 'cph' },
      ctx
    )
  })

  it('opens on the page sample section in a preview with no section', () => {
    const ctx = {
      ...contextForPage('consignment-address-select', { query: {} }),
      preview: true,
      sample: { section: 'place-of-origin' }
    }

    const model = {}
    consignmentAddressSelectPage.get(ctx, model)

    expect(consignmentAddressSelectPage.load(ctx)).toBeUndefined()
    expect(model.sectionHeading).toBe(
      pageWordsOf('roles-and-addresses').sections['place-of-origin'].heading
    )
    expect(model.formAction).toBe(
      pickerAddressOfSection(ctx.journey, 'place-of-origin')
    )
    expect(model.formAction).toMatch(/\?section=place-of-origin$/)
  })
})

describe('consignment address select with the add button by the heading and save and return', () => {
  const signInJourney = journeyContext('sign-in-to-dashboard')
  const page = consignmentAddressSelectPageOf({
    addsThroughSectionPages: true,
    addButtonBesideHeading: true,
    offersSaveAndReturn: true
  })
  const overviewAddress = signInJourney.pageAddressOf('notification-hub')
  const pickerContext = (section, options = {}) =>
    signInJourney.contextForPage('consignment-address-select', {
      data: {},
      query: { section },
      ...options
    })

  it.each([
    ['consignee', 'find-address'],
    ['place-of-origin', 'consignment-add-address']
  ])(
    'opens %s through %s when the picker builds its own add pages',
    (sectionId, pageId) => {
      const model = {}

      page.get(pickerContext(sectionId), model)

      expect(model.addAddressHref).toBe(
        `${signInJourney.pageAddressOf(pageId)}?section=${sectionId}`
      )
    }
  )

  it('puts the add button by the heading, offers the overview and warns from the page words for the place of destination', () => {
    const ctx = pickerContext('place-of-destination')
    const model = {}

    page.get(ctx, model)

    expect(model.addButtonBesideHeading).toBe(true)
    expect(model.overviewAddress).toBe(overviewAddress)
    expect(model.sectionWarning).toBe(
      ctx.page.content.text.sectionWarnings['place-of-destination']
    )
  })

  it('gives no warning for the place of origin', () => {
    const model = {}

    page.get(pickerContext('place-of-origin'), model)

    expect(model.sectionWarning).toBeUndefined()
  })

  it('returns to the overview on save and return', () => {
    const ctx = pickerContext('place-of-origin', { body: { action: 'hub' } })

    const outcome = page.process(ctx, page.validate(ctx).value)

    expect(outcome).toEqual({ redirect: overviewAddress })
  })
})

describe('the address View link of consignment address select', () => {
  const openedPickerOf = (journeyId, page) => {
    const ctx = journeyContext(journeyId).contextForPage(
      'consignment-address-select',
      { query: { section: 'consignee' } }
    )
    const model = {}
    page.get(ctx, model)
    return { model, addressId: model.addresses[0].id }
  }

  it('fills the address id into the declared View address, with only the return in the query', () => {
    const declaredViewAddress = journeyContext('import-notification')
      .pageLinksOf('consignment-address-select')
      .find((link) => link.text === 'View').goto
    const { model, addressId } = openedPickerOf(
      'import-notification',
      consignmentAddressSelectPageOf({
        addsThroughSectionPages: true,
        addButtonBesideHeading: true,
        offersSaveAndReturn: true
      })
    )

    expect(model.addresses[0].viewHref).toBe(
      `${declaredViewAddress.replace(':addressId', addressId)}?${new URLSearchParams(
        {
          return: model.formAction
        }
      )}`
    )
  })

  it('puts the address id and the return in the query of the address book view page', () => {
    const { model, addressId } = openedPickerOf(
      'heroku-first-notification',
      consignmentAddressSelectPage
    )

    expect(model.addresses[0].viewHref).toBe(
      `${pageAddressOf('address-book-view')}?${new URLSearchParams({
        addressId,
        return: model.formAction
      })}`
    )
  })
})
