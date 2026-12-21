import { afterEach, describe, expect, it, vi } from 'vitest'
import {
  expectOneLog,
  journeyContext
} from '../../../test-support/converted-journey-context'
import {
  completeSession,
  pageAddressOf,
  pageWordsOf,
  contextForPage
} from '../../../test-support/heroku-first-notification-context'

const {
  parseCopyAction,
  sectionStates,
  storeAddressInSection
} = require('./address-sections')
const { rolesAndAddressesPageOf } = require('./roles-and-addresses')

describe('where each section is added and changed', () => {
  const statesOf = (data) =>
    sectionStates(
      contextForPage('roles-and-addresses').journey,
      data,
      pageWordsOf('roles-and-addresses').sections
    )

  it('opens the picker with the section for each address section', () => {
    const states = statesOf({})

    expect(
      states.filter(({ id }) => id !== 'cph').map(({ id, href }) => [id, href])
    ).toEqual(
      [
        'place-of-origin',
        'consignor-or-exporter',
        'consignee',
        'importer',
        'place-of-destination'
      ].map((id) => [
        id,
        `${pageAddressOf('consignment-address-select')}?section=${id}`
      ])
    )
  })

  it('opens the CPH number page for the CPH section, to add and to change', () => {
    const cph = statesOf(completeSession()).find(({ id }) => id === 'cph')

    expect(cph.href).toBe(pageAddressOf('cph-number'))
    expect(cph.changeHref).toBe(pageAddressOf('cph-number'))
  })
})

describe('parsing a same-as action', () => {
  it.each([
    ['same-as-place-of-origin:consignor-or-exporter', 'place-of-origin'],
    ['same-as-consignee:importer', 'consignee'],
    ['same-as-consignee:place-of-destination', 'consignee']
  ])('reads %s as a copy from %s', (action, sourceSectionId) => {
    expect(parseCopyAction(action)).toEqual({
      sectionId: action.split(':')[1],
      sourceSectionId
    })
  })

  it.each([
    'same-as-importer:consignee',
    'same-as-cph:consignee',
    'same-as-consignee',
    'continue',
    ''
  ])('reads %j as no copy', (action) => {
    expect(parseCopyAction(action)).toBeUndefined()
  })
})

describe('storing an address in a section', () => {
  it('writes the name, lines and country with the id, and no other field', () => {
    const answers = {}

    storeAddressInSection(answers, 'consignee', {
      id: 'tech-imports-ltd',
      name: 'Tech Imports Ltd',
      addressLines: ['1 High Street', 'Leeds'],
      country: 'United Kingdom',
      email: 'tech@example.com'
    })

    expect(answers).toEqual({
      consigneeAddressId: 'tech-imports-ltd',
      consigneeAddress: {
        name: 'Tech Imports Ltd',
        addressLines: ['1 High Street', 'Leeds'],
        country: 'United Kingdom'
      }
    })
  })
})

describe('removing what a section holds', () => {
  afterEach(() => vi.restoreAllMocks())

  const signInJourney = journeyContext('sign-in-to-dashboard')
  const page = rolesAndAddressesPageOf({
    asksForContactAddress: false,
    offersRemove: true
  })
  const withPlaceOfOrigin = () => {
    const data = {}
    storeAddressInSection(data, 'place-of-origin', {
      id: 'origin-1',
      name: 'Origin Farm',
      addressLines: ['1 Farm Lane'],
      country: 'Ireland'
    })
    return data
  }

  it('offers removal only for a section holding an answer', () => {
    const model = {}

    page.get(
      signInJourney.contextForPage('roles-and-addresses', {
        data: withPlaceOfOrigin()
      }),
      model
    )

    const removeActions = Object.fromEntries(
      model.sections.map(({ id, removeAction }) => [id, removeAction])
    )
    expect(removeActions['place-of-origin']).toBe(
      'remove-address:place-of-origin'
    )
    expect(removeActions.consignee).toBeUndefined()
  })

  it('clears the section address and id, stays on the page and logs once', () => {
    const info = vi.spyOn(console, 'info').mockImplementation(() => {})
    const ctx = signInJourney.contextForPage('roles-and-addresses', {
      data: withPlaceOfOrigin(),
      body: { action: 'remove-address:place-of-origin' }
    })

    const outcome = page.process(ctx, page.validate(ctx).value)

    expect(ctx.data.placeOfOriginAddress).toBeNull()
    expect(ctx.data.placeOfOriginAddressId).toBeNull()
    expect(outcome).toEqual({ redirect: ctx.page.path })
    expectOneLog(
      info,
      'Consignment address section cleared',
      { sectionId: 'place-of-origin' },
      ctx
    )
  })

  it('clears the CPH number', () => {
    vi.spyOn(console, 'info').mockImplementation(() => {})
    const ctx = signInJourney.contextForPage('roles-and-addresses', {
      data: { cphNumber: '12/345/6789' },
      body: { action: 'remove-address:cph' }
    })

    page.process(ctx, page.validate(ctx).value)

    expect(ctx.data.cphNumber).toBeNull()
  })

  it('clears the permanent address, its id, its answers and every animal address', () => {
    vi.spyOn(console, 'info').mockImplementation(() => {})
    const ctx = signInJourney.contextForPage('roles-and-addresses', {
      data: {
        permanentAddress: { name: 'Hill Farm' },
        permanentAddressId: 'permanent-1',
        permanentAddressSameAsDestination: 'no',
        permanentAddressSummary: 'Hill Farm, Leeds',
        permanentAnimalAddresses: {
          'horse-1': { name: 'Hill Farm' },
          'horse-2': { name: 'Low Farm' }
        }
      },
      body: { action: 'remove-address:permanent-address' }
    })

    page.process(ctx, page.validate(ctx).value)

    expect(ctx.data).toMatchObject({
      permanentAddress: null,
      permanentAddressId: null,
      permanentAddressSameAsDestination: null,
      permanentAddressSummary: null
    })
    expect(ctx.data.permanentAnimalAddresses).toEqual({})
  })

  it('reads no remove action without the option', () => {
    const ctx = signInJourney.contextForPage('roles-and-addresses', {
      data: withPlaceOfOrigin(),
      body: { action: 'remove-address:place-of-origin' }
    })

    const { value } = rolesAndAddressesPageOf({
      asksForContactAddress: false
    }).validate(ctx)

    expect(value.removedSectionId).toBeUndefined()
  })
})
