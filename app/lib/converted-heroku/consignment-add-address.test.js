import { afterEach, describe, expect, it, vi } from 'vitest'
import {
  addressDesignsSession,
  expectOneLog,
  expectUnlistedAnswerWarning,
  journeyContext,
  quietInfoLog
} from '../../../test-support/converted-journey-context'
import { POSTCODE_WITH_ADDRESSES } from '../../../tests/e2e/helpers/postcode-lookup'

const { emptyManualAddress } = require('./address-book-manual-address')
const { consignmentAddAddressPageOf } = require('./consignment-add-address')
const { findAddressSelectPage } = require('./find-address')
const { rolesAndAddressesPageOf } = require('./roles-and-addresses')

const consignmentAddAddressPage = consignmentAddAddressPageOf()

const { contextForPage, pageAddressOf } = journeyContext('sign-in-to-dashboard')

const sectionAddressOf = (pageId, sectionId) =>
  `${pageAddressOf(pageId)}?section=${sectionId}`

const posted = {
  addressBookManualNameOrOrganisation: 'Hill Farm',
  addressBookManualAddressLine1: '14 HOLME VALE',
  addressBookManualTownOrCity: 'ROSSENDALE',
  addressBookManualPostcode: 'BB4 4AF',
  addressBookManualCountry: 'France',
  addressBookManualEmail: 'hill@example.com',
  addressBookManualPhone: '01706 000000'
}

const addAddressContext = (sectionId, { body = {}, data = {} } = {}) =>
  contextForPage('consignment-add-address', {
    data,
    body,
    query: { section: sectionId }
  })

const savedFrom = (sectionId, body) => {
  const ctx = addAddressContext(sectionId, { body })
  const outcome = consignmentAddAddressPage.validate(ctx)
  return {
    ctx,
    outcome,
    result: outcome.ok
      ? consignmentAddAddressPage.process(ctx, outcome.value)
      : undefined
  }
}

describe('adding an address from a picker', () => {
  afterEach(() => vi.restoreAllMocks())

  it('offers the section category other uses, with the section words and a found address filled in', () => {
    const ctx = addAddressContext('consignee', {
      data: {
        foundAddress: {
          step: 'consignee',
          address: { addressLine1: '14 HOLME VALE' }
        }
      }
    })
    const model = {}

    consignmentAddAddressPage.get(ctx, model)

    const words = ctx.page.content.text
    expect(model).toMatchObject({
      heading: words.headings.consignee,
      usesHint: words.uses.hints.consignee,
      backLink: sectionAddressOf('find-address', 'consignee'),
      cancelHref: pageAddressOf('notification-hub'),
      countryItems: [
        { value: 'United Kingdom', text: 'United Kingdom', selected: true }
      ]
    })
    expect(model.manualAddress.addressLine1).toBe('14 HOLME VALE')
    expect(model.useItems.map(({ value }) => value)).toEqual([
      'importer',
      'place-of-destination'
    ])
  })

  it('offers an importer the consignee and then the place of destination as other uses', () => {
    const model = {}

    consignmentAddAddressPage.get(addAddressContext('importer'), model)

    expect(model.useItems.map(({ value }) => value)).toEqual([
      'consignee',
      'place-of-destination'
    ])
  })

  it('goes back to the picker for a section not found by postcode', () => {
    const ctx = addAddressContext('place-of-origin')
    const model = {}

    consignmentAddAddressPage.get(ctx, model)

    expect(model.backLink).toBe(
      sectionAddressOf('consignment-address-select', 'place-of-origin')
    )
    expect(model.useItems.map(({ value }) => value)).toEqual(['consignor'])
  })

  it('refuses an empty name with the page words', () => {
    const { ctx, outcome } = savedFrom('place-of-origin', {
      ...posted,
      addressBookManualNameOrOrganisation: ''
    })

    expect(outcome.ok).toBe(false)
    expect(outcome.errors.addressBookManualNameOrOrganisation.text).toBe(
      ctx.page.content.text.errors.nameOrOrganisation
    )
  })

  it('saves the address with the section use and the chosen uses, chooses it for the section with its banner name and logs once', () => {
    const info = quietInfoLog()

    const { ctx, result } = savedFrom('consignee', {
      ...posted,
      addressUses: ['_unchecked', 'importer'],
      action: 'select'
    })

    const [added] = ctx.data.addressBookAddedAddresses
    expect(result).toEqual({ redirect: pageAddressOf('roles-and-addresses') })
    expect(added).toMatchObject({
      name: 'Hill Farm',
      country: 'United Kingdom',
      types: ['consignee', 'importer']
    })
    expect(ctx.data.consigneeAddressId).toBe(added.id)
    expect(ctx.data.consigneeAddress).toEqual({
      name: 'Hill Farm',
      addressLines: ['14 HOLME VALE', 'ROSSENDALE, BB4 4AF'],
      country: 'United Kingdom'
    })
    expect(ctx.data.consignmentAddressSuccessMessage).toBe('Hill Farm')
    expectOneLog(
      info,
      'Address added for a section',
      {
        sectionId: 'consignee',
        addressId: added.id,
        notificationReference: null,
        chosenForSection: true
      },
      ctx
    )
  })

  it('saves without choosing and returns to the picker with its banner name', () => {
    quietInfoLog()

    const { ctx, result } = savedFrom('place-of-origin', {
      ...posted,
      action: 'return'
    })

    expect(result).toEqual({
      redirect: sectionAddressOf(
        'consignment-address-select',
        'place-of-origin'
      )
    })
    expect(ctx.data.placeOfOriginAddressId).toBeUndefined()
    expect(ctx.data.consignmentAddressSuccessMessage).toBe('Hill Farm')
  })

  it('shows the added address banner once on roles and addresses after choosing it for the section', () => {
    quietInfoLog()
    const { ctx } = savedFrom('consignee', { ...posted, action: 'select' })
    const rolesPage = rolesAndAddressesPageOf({ asksForContactAddress: false })
    const rolesContext = contextForPage('roles-and-addresses', {
      data: ctx.data
    })
    const shown = {}
    const shownAgain = {}

    rolesPage.get(rolesContext, shown)
    rolesPage.get(rolesContext, shownAgain)

    expect(shown.addedMessage).toBe(
      rolesContext.page.content.text.addedBanner.replace('{name}', 'Hill Farm')
    )
    expect(shownAgain.addedMessage).toBe('')
  })

  it('redirects to roles and addresses for a section it cannot add to', () => {
    vi.spyOn(console, 'warn').mockImplementation(() => {})
    const ctx = addAddressContext('cph')

    expect(consignmentAddAddressPage.load(ctx)).toEqual({
      redirect: pageAddressOf('roles-and-addresses')
    })
  })

  it.each([['cph'], [undefined]])(
    'posting for the section %j redirects to roles and addresses',
    (sectionId) => {
      vi.spyOn(console, 'warn').mockImplementation(() => {})
      const ctx = contextForPage('consignment-add-address', {
        data: {},
        body: posted,
        query: sectionId ? { section: sectionId } : {}
      })

      const outcome = consignmentAddAddressPage.validate(ctx)
      const result = consignmentAddAddressPage.process(ctx, outcome.value)

      expect(result).toEqual({ redirect: pageAddressOf('roles-and-addresses') })
      expect(ctx.data.addressBookAddedAddresses).toBeUndefined()
    }
  )

  it('saves only the listed uses and warns once for an unlisted one', () => {
    quietInfoLog()
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})

    const { ctx } = savedFrom('consignee', {
      ...posted,
      addressUses: ['importer', 'transporter'],
      action: 'select'
    })

    const [added] = ctx.data.addressBookAddedAddresses
    expect(added.types).toEqual(['consignee', 'importer'])
    expectUnlistedAnswerWarning(warn, 'addressUses', ctx)
  })

  it('opens with an empty form for a section other than the one the address was found for', async () => {
    quietInfoLog()
    const findContext = contextForPage('find-address-select', {
      data: { findAddressPostcode: POSTCODE_WITH_ADDRESSES },
      query: { section: 'consignee' },
      body: { foundAddressId: '0' }
    })
    const outcome = await findAddressSelectPage.validate(findContext)
    findAddressSelectPage.process(findContext, outcome.value)
    const importerContext = addAddressContext('importer', {
      data: findContext.data
    })
    const model = {}

    consignmentAddAddressPage.get(importerContext, model)

    expect(model.manualAddress).toEqual(emptyManualAddress())
  })
})

describe('adding an address with the address types design', () => {
  afterEach(() => vi.restoreAllMocks())

  const importJourney = journeyContext('import-notification')
  const designPage = consignmentAddAddressPageOf({ offersAddressDesigns: true })
  const onDesignPage = (sectionId, body = {}) =>
    importJourney.contextForPage('consignment-add-address', {
      data: addressDesignsSession({ addressTypes: true }),
      body,
      query: { section: sectionId }
    })

  it("offers no other uses and says the type the address is saved as in the page file's words", () => {
    const model = {}

    designPage.get(onDesignPage('place-of-origin'), model)

    expect(model.useItems).toEqual([])
    expect(model.savedAsText).toBe(
      importJourney.pageWordsOf('consignment-add-address').uses.savedAs[
        'place-of-origin'
      ]
    )
  })

  it("asks for a manual address in the page file's address types design fields, with no county and a country to select", () => {
    const model = {}

    designPage.get(onDesignPage('place-of-origin'), model)

    const fieldWords = importJourney.pageWordsOf(
      'consignment-add-address'
    ).addressTypesDesignManualFields
    expect(model.addressFieldWords).toBe(fieldWords)
    expect(model.omitsCounty).toBe(true)
    expect(model.countryItems[0]).toEqual({
      value: '',
      text: fieldWords.selectCountry,
      selected: true
    })
  })

  it("asks for a manual address in the page file's manual fields, with a county, without the address types design", () => {
    const model = {}
    const ctx = importJourney.contextForPage('consignment-add-address', {
      data: {},
      query: { section: 'place-of-origin' }
    })

    designPage.get(ctx, model)

    expect(model.addressFieldWords).toBe(
      importJourney.pageWordsOf('consignment-add-address').manualFields
    )
    expect(model.omitsCounty).toBe(false)
    expect(model.countryItems.every(({ value }) => value)).toBe(true)
  })

  it('saves the address with the section type only', () => {
    quietInfoLog()
    const ctx = onDesignPage('place-of-origin', {
      ...posted,
      addressUses: ['consignor'],
      action: 'select'
    })

    designPage.process(ctx, designPage.validate(ctx).value)

    expect(ctx.data.addressBookAddedAddresses[0].types).toEqual([
      'place-of-origin'
    ])
  })
})
