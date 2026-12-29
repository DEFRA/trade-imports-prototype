import { afterEach, describe, expect, it, vi } from 'vitest'
import {
  MERGEABLE_PAIR_IDS,
  addressDesignsSession,
  expectOneLog,
  expectUnlistedAnswerWarning,
  journeyContext,
  mergeablePairSession,
  modelOf,
  quietInfoLog,
  submitPage,
  UK_ADDRESS_CATEGORY,
  ukCategorySession
} from '../../../test-support/converted-journey-context'
import { POSTCODE_WITH_ADDRESSES } from '../../../tests/e2e/helpers/postcode-lookup'

const { addressBookAddPageOf } = require('./address-book-add')
const { addressBookLookupPageOf } = require('./address-book-lookup')
const { addressBookViewPageOf } = require('./address-book-view')
const { deleteAddressPageOf } = require('./delete-address')
const { addressBookEntries, addEntry } = require('./address-book-entries')
const { usesOfTypes } = require('./address-categories')
const { pickerAddressOfSection } = require('./picker-address')
const realData = require('./real-data')

const { contextForPage, pageAddressOf } = journeyContext(
  'heroku-first-notification'
)
const signIn = journeyContext('sign-in-to-dashboard')

const manualPosted = {
  addressBookManualNameOrOrganisation: 'Hill Farm',
  addressBookManualAddressLine1: '1 High Street',
  addressBookManualAddressLine2: '',
  addressBookManualTownOrCity: 'Leeds',
  addressBookManualCounty: '',
  addressBookManualPostcode: 'LS1 1AA',
  addressBookManualCountry: 'United Kingdom',
  addressBookManualEmail: 'hill@example.com',
  addressBookManualPhone: '01132 000000'
}

const addressBookLookupPage = addressBookLookupPageOf({
  asksForContactAddress: true
})
const addressBookViewPage = addressBookViewPageOf()
const deleteAddressPage = deleteAddressPageOf()
const addressCategoryPage = addressBookAddPageOf({ choosesCategory: true })

const firstEntryOf = (data, ctx) =>
  addressBookEntries(data, ctx.page.content.text)[0]

const consignorEntryOf = (ctx) =>
  addressBookEntries(ctx.data, ctx.page.content.text).find(
    ({ types }) => usesOfTypes(types).join() === 'consignor'
  )

const signInConsignorContext = (pageId, options) => {
  const opened = signIn.contextForPage(pageId, { data: {} })
  return signIn.contextForPage(pageId, {
    data: {},
    query: { addressId: consignorEntryOf(opened).id },
    ...options
  })
}

const submitted = (pageId, page, options) => {
  const ctx = contextForPage(pageId, { data: {}, ...options })
  return { ctx, result: submitPage(page, ctx) }
}

const chosenCategory = (addressCategory) => {
  const ctx = signIn.contextForPage('address-book-add', {
    data: {},
    body: { addressCategory }
  })
  return { ctx, result: submitPage(addressCategoryPage, ctx) }
}

describe('the add page', () => {
  afterEach(() => vi.restoreAllMocks())

  it('stores a listed type', () => {
    const { ctx } = submitted('address-book-add', addressBookAddPageOf(), {
      body: { addressType: 'consignee' }
    })

    expect(ctx.data.addressBookAddressType).toBe('consignee')
  })

  it('stores no type and logs nothing when none is chosen', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
    const { ctx } = submitted('address-book-add', addressBookAddPageOf(), {
      body: {}
    })

    expect(ctx.data.addressBookAddressType).toBeNull()
    expect(warn).not.toHaveBeenCalled()
  })

  it('stores no type and warns once for an unlisted type', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
    const { ctx } = submitted('address-book-add', addressBookAddPageOf(), {
      body: { addressType: 'not-a-type' }
    })

    expect(ctx.data.addressBookAddressType).toBeNull()
    expectUnlistedAnswerWarning(warn, 'addressType', ctx)
  })

  it('clears the chosen type on opening', () => {
    const data = { addressBookAddressType: 'consignee' }

    addressBookAddPageOf().load(contextForPage('address-book-add', { data }))

    expect(data.addressBookAddressType).toBeNull()
  })
})

describe('the add details page', () => {
  afterEach(() => vi.restoreAllMocks())

  it('redirects to the add page and warns once when no type is chosen and no return is named', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
    const ctx = contextForPage('address-book-lookup', { data: {} })

    const result = addressBookLookupPage.load(ctx)

    expect(result).toEqual({ redirect: pageAddressOf('address-book-add') })
    expectOneLog(warn, 'Address type not chosen, redirected', {}, ctx)
  })

  it('carries the address search options and keeps the manual fields hidden when opened for a type', () => {
    const ctx = contextForPage('address-book-lookup', {
      data: { addressBookAddressType: 'consignee' }
    })
    const model = {}

    addressBookLookupPage.get(ctx, model)

    expect(JSON.parse(model.searchOptionsJson)).toContainEqual(
      expect.objectContaining({ id: 'acorn-farm-kirkby' })
    )
    expect(model.isManualShown).toBe(false)
  })

  it('shows the manual fields with the posted values after a refusal', () => {
    const ctx = contextForPage('address-book-lookup', {
      data: { addressBookAddressType: 'consignee' }
    })
    const model = {
      values: { manualAddress: { nameOrOrganisation: 'Hill Farm' } }
    }

    addressBookLookupPage.get(ctx, model)

    expect(model.isManualShown).toBe(true)
  })

  it('refuses a missing required field with the page words', () => {
    const { result, ctx } = submitted(
      'address-book-lookup',
      addressBookLookupPage,
      {
        data: { addressBookAddressType: 'consignee' },
        body: { ...manualPosted, addressBookManualPostcode: '' }
      }
    )

    expect(result.ok).toBe(false)
    expect(result.errors.addressBookManualPostcode.text).toBe(
      ctx.page.content.text.errors.postcode
    )
  })

  it('adds the entry first, clears the type and goes to the address book with the name for the banner', () => {
    const info = quietInfoLog()
    const { ctx, result } = submitted(
      'address-book-lookup',
      addressBookLookupPage,
      {
        data: { addressBookAddressType: 'consignee' },
        body: manualPosted
      }
    )

    const [added] = ctx.data.addressBookAddedAddresses
    expect(result).toEqual({ redirect: pageAddressOf('address-book') })
    expect(added).toMatchObject({ name: 'Hill Farm', types: ['consignee'] })
    expect(ctx.data.addressBookAddressType).toBeNull()
    expect(ctx.data.addressBookSuccessMessage).toEqual({
      kind: 'added',
      name: 'Hill Farm'
    })
    expectOneLog(
      info,
      'Address added to the address book',
      { addressId: added.id, addressTypes: added.types },
      ctx
    )
  })

  it('chooses the new address for the picker section it came from and returns to the picker', () => {
    quietInfoLog()
    const { ctx, result } = submitted(
      'address-book-lookup',
      addressBookLookupPage,
      { body: manualPosted, query: { from: 'place-of-origin' } }
    )

    const [added] = ctx.data.addressBookAddedAddresses
    expect(result).toEqual({
      redirect: pickerAddressOfSection(ctx.journey, 'place-of-origin')
    })
    expect(ctx.data.placeOfOriginAddressId).toBe(added.id)
    expect(ctx.data.placeOfOriginAddress.name).toBe('Hill Farm')
    expect(ctx.data.consignmentAddressSuccessMessage).toBe('Hill Farm')
  })

  it('chooses the new address as the contact address and returns to the contact address page', () => {
    quietInfoLog()
    const { ctx, result } = submitted(
      'address-book-lookup',
      addressBookLookupPage,
      { body: manualPosted, query: { from: 'contact-address' } }
    )

    const [added] = ctx.data.addressBookAddedAddresses
    expect(result).toEqual({
      redirect: pageAddressOf('contact-address-for-consignment')
    })
    expect(added.types).toEqual(['branch-address'])
    expect(ctx.data.contactAddressId).toBe(added.id)
    expect(ctx.data.contactAddressSuccessMessage).toBe('Hill Farm')
  })

  it('treats an unknown return as none and warns once with the return', () => {
    quietInfoLog()
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
    const { ctx, result } = submitted(
      'address-book-lookup',
      addressBookLookupPage,
      {
        data: { addressBookAddressType: 'consignee' },
        body: manualPosted,
        query: { from: 'elsewhere' }
      }
    )

    expect(result).toEqual({ redirect: pageAddressOf('address-book') })
    expectOneLog(
      warn,
      'Address return not recognised, treated as none',
      { from: 'elsewhere' },
      ctx
    )
  })

  it('treats a contact address return as unknown where the journey asks for no contact address, and returns to the address book', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
    const page = addressBookLookupPageOf({ changesUses: true })
    const ctx = signIn.contextForPage('address-book-lookup', {
      data: { addressBookAddressType: 'consignee' },
      query: { from: 'contact-address' }
    })
    const model = {}

    page.load(ctx)
    expect(() => page.get(ctx, model)).not.toThrow()

    expect(model.cancelHref).toBe(signIn.pageAddressOf('address-book'))
    expect(model.backHref).toBe(signIn.pageAddressOf('address-book-add'))
    expectOneLog(
      warn,
      'Address return not recognised, treated as none',
      { from: 'contact-address' },
      ctx
    )
  })

  it('goes back to the picker on cancel and clears the type', () => {
    const { ctx, result } = submitted(
      'address-book-lookup',
      addressBookLookupPage,
      {
        data: { addressBookAddressType: 'consignee' },
        body: { action: 'cancel' },
        query: { from: 'consignee' }
      }
    )

    expect(result).toEqual({
      redirect: pickerAddressOfSection(ctx.journey, 'consignee')
    })
    expect(ctx.data.addressBookAddressType).toBeNull()
  })

  describe('in change mode', () => {
    const baseEntryId = () => {
      const ctx = contextForPage('address-book-lookup', { data: {} })
      return firstEntryOf({}, ctx).id
    }

    it('fills the manual fields from the entry', () => {
      const addressId = baseEntryId()
      const ctx = contextForPage('address-book-lookup', {
        data: {},
        query: { addressId }
      })
      const model = {}

      addressBookLookupPage.get(ctx, model)

      expect(model.manualAddress).toEqual(firstEntryOf({}, ctx).details)
      expect(model.isManualShown).toBe(true)
      expect(model.searchOptionsJson).toBe('')
    })

    it('records the update of a base entry, goes to the address book with the updated banner and logs once', () => {
      const info = quietInfoLog()
      const addressId = baseEntryId()
      const { ctx, result } = submitted(
        'address-book-lookup',
        addressBookLookupPage,
        { body: manualPosted, query: { addressId } }
      )

      expect(result).toEqual({ redirect: pageAddressOf('address-book') })
      expect(firstEntryOf(ctx.data, ctx)).toMatchObject({
        id: addressId,
        name: 'Hill Farm'
      })
      expect(ctx.data.addressBookSuccessMessage).toEqual({
        kind: 'updated',
        name: 'Hill Farm'
      })
      expectOneLog(
        info,
        'Address changed in the address book',
        { addressId },
        ctx
      )
    })

    it('redirects to the address book and warns once for an unknown address', () => {
      const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
      const ctx = contextForPage('address-book-lookup', {
        data: {},
        query: { addressId: 'no-such-address' }
      })

      expect(addressBookLookupPage.load(ctx)).toEqual({
        redirect: pageAddressOf('address-book')
      })
      expectOneLog(
        warn,
        'Address not found, redirected',
        { addressId: 'no-such-address' },
        ctx
      )
    })
  })
})

describe('the view page', () => {
  afterEach(() => vi.restoreAllMocks())

  const [transporter] = realData.transporters()

  it('shows the name as the heading and the rows of the details, with edit and delete for an entry', () => {
    const [entryId] = [
      firstEntryOf({}, contextForPage('address-book-view', { data: {} })).id
    ]
    const ctx = contextForPage('address-book-view', {
      data: {},
      query: { addressId: entryId }
    })
    const model = {}

    addressBookViewPage.get(ctx, model)

    expect(model.heading).toBe(firstEntryOf({}, ctx).name)
    expect(model.summaryRows[0].key.text).toBe(
      ctx.page.content.text.summaryLabels.nameOrOrganisation
    )
    expect(model.canManage).toBe(true)
    expect(model.editHref).toBe(
      `${pageAddressOf('address-book-lookup')}?addressId=${entryId}`
    )
  })

  it('offers no edit or delete for a transporter added in the notification', () => {
    const data = {
      addedTransporters: [
        { id: 'added-transporter-1', name: 'Jo', address: 'Leeds, LS1 1AA, UK' }
      ]
    }
    const ctx = contextForPage('address-book-view', {
      data,
      query: { addressId: 'added-transporter-1' }
    })
    const model = {}

    addressBookViewPage.get(ctx, model)

    expect(model.canManage).toBe(false)
  })

  it('views a snapshot transporter and goes back to a return inside the journey', () => {
    const returnAddress = pageAddressOf('transporter')
    const ctx = contextForPage('address-book-view', {
      data: {},
      query: { addressId: transporter.id, return: returnAddress }
    })
    const model = {}

    addressBookViewPage.get(ctx, model)

    expect(model.heading).toBe(transporter.name)
    expect(model.backLink).toBe(returnAddress)
  })

  it('goes back to the address book and warns once for a return outside the journey', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
    const ctx = contextForPage('address-book-view', {
      data: {},
      query: { addressId: transporter.id, return: 'https://example.com/' }
    })
    const model = {}

    addressBookViewPage.load(ctx)
    addressBookViewPage.get(ctx, model)

    expect(model.backLink).toBe(pageAddressOf('address-book'))
    expectOneLog(
      warn,
      'Return outside the journey ignored',
      { addressId: transporter.id },
      ctx
    )
  })

  it('redirects to the address book and warns once for an unknown address', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
    const ctx = contextForPage('address-book-view', {
      data: {},
      query: { addressId: 'no-such-address' }
    })

    expect(addressBookViewPage.load(ctx)).toEqual({
      redirect: pageAddressOf('address-book')
    })
    expectOneLog(
      warn,
      'Address not found, redirected',
      { addressId: 'no-such-address' },
      ctx
    )
  })
})

describe('an address book entry where the page asks what it can be used for', () => {
  afterEach(() => vi.restoreAllMocks())

  it('ends the details with what the entry can be used for, from the page words', () => {
    const ctx = signInConsignorContext('address-book-view')
    const words = ctx.page.content.text
    const model = {}

    addressBookViewPageOf({ showsUses: true }).get(ctx, model)

    expect(model.summaryRows.at(-1)).toEqual({
      key: { text: words.usesLabel },
      value: { html: words.useLabels.consignor }
    })
  })

  it('asks for the uses of the entry category with the entry own uses ticked, and the change notice', () => {
    const ctx = signInConsignorContext('address-book-lookup')
    const words = ctx.page.content.text
    const model = {}

    addressBookLookupPageOf({ changesUses: true }).get(ctx, model)

    expect(model.changeNotice).toBe(words.changeNotice)
    expect(model.usesFieldset).toEqual({
      legend: words.uses.changeLegend,
      hint: words.uses.changeHint
    })
    expect(model.useItems).toEqual([
      {
        value: 'place-of-origin',
        text: words.uses.options['place-of-origin'],
        hint: { text: words.uses.optionHints['place-of-origin'] },
        checked: false
      },
      {
        value: 'consignor',
        text: words.uses.options.consignor,
        hint: { text: words.uses.optionHints.consignor },
        checked: true
      }
    ])
  })

  it('refuses a change with no use ticked, with the page words', () => {
    const ctx = signInConsignorContext('address-book-lookup', {
      body: manualPosted
    })

    const outcome = addressBookLookupPageOf({ changesUses: true }).validate(ctx)

    expect(outcome.ok).toBe(false)
    expect(outcome.errors.addressUses.text).toBe(
      ctx.page.content.text.errors.addressUses
    )
  })

  it('saves the ticked uses as the entry types', () => {
    quietInfoLog()
    const page = addressBookLookupPageOf({ changesUses: true })
    const ctx = signInConsignorContext('address-book-lookup', {
      body: { ...manualPosted, addressUses: ['place-of-origin', 'consignor'] }
    })
    const addressId = ctx.query.addressId

    submitPage(page, ctx)

    expect(
      addressBookEntries(ctx.data, ctx.page.content.text).find(
        ({ id }) => id === addressId
      ).types
    ).toEqual(['place-of-origin', 'consignor'])
  })

  it('shows no uses and asks for none without the options', () => {
    const ctx = signInConsignorContext('address-book-lookup')
    const model = {}

    addressBookLookupPageOf().get(ctx, model)

    expect(model.useItems).toEqual([])
    expect(model.changeNotice).toBeUndefined()
  })
})

describe('the delete page', () => {
  afterEach(() => vi.restoreAllMocks())

  const deleted = (data, addressId) => {
    const ctx = contextForPage('delete-address', {
      data,
      query: { addressId }
    })
    return { ctx, result: submitPage(deleteAddressPage, ctx) }
  }

  it('summarises the address it deletes as its name, lines and country', () => {
    const ctx = signInConsignorContext('delete-address')
    const entry = consignorEntryOf(ctx)
    const model = {}

    deleteAddressPageOf({ summarisesAddress: true }).get(ctx, model)

    expect(model.summaryRows).toEqual([
      {
        key: { text: ctx.page.content.text.addressLabel },
        lines: [entry.name, ...entry.addressLines, entry.country]
      }
    ])
  })

  it('removes an added entry, goes to the address book with the deleted banner and logs once', () => {
    const info = quietInfoLog()
    const data = {}
    addEntry(data, {
      id: 'added-1',
      name: 'Hill Farm',
      types: ['consignee'],
      addressLines: ['1 High Street'],
      country: 'United Kingdom',
      details: {}
    })

    const { ctx, result } = deleted(data, 'added-1')

    expect(result).toEqual({ redirect: pageAddressOf('address-book') })
    expect(data.addressBookAddedAddresses).toEqual([])
    expect(data.addressBookSuccessMessage).toEqual({
      kind: 'deleted',
      name: 'Hill Farm'
    })
    expectOneLog(
      info,
      'Address deleted from the address book',
      { addressId: 'added-1' },
      ctx
    )
  })

  it('records the id of a deleted base entry', () => {
    quietInfoLog()
    const data = {}
    const { id } = firstEntryOf(
      data,
      contextForPage('delete-address', { data })
    )

    deleted(data, id)

    expect(data.addressBookDeletedAddressIds).toEqual([id])
  })

  it('refuses to delete an address that is not an entry, redirects to its view and logs once', () => {
    const info = quietInfoLog()
    const data = {
      addedTransporters: [
        { id: 'added-transporter-1', name: 'Jo', address: 'Leeds, LS1 1AA, UK' }
      ]
    }

    const { ctx, result } = deleted(data, 'added-transporter-1')

    expect(result).toEqual({
      redirect: `${pageAddressOf('address-book-view')}?addressId=added-transporter-1`
    })
    expect(data.addressBookDeletedAddressIds).toBeUndefined()
    expectOneLog(
      info,
      'Delete refused for an address that is not an entry, redirected to its view',
      { addressId: 'added-transporter-1' },
      ctx
    )
  })

  it('redirects to the address book and warns once for an unknown address', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
    const ctx = contextForPage('delete-address', {
      data: {},
      query: { addressId: 'no-such-address' }
    })

    expect(deleteAddressPage.load(ctx)).toEqual({
      redirect: pageAddressOf('address-book')
    })
    expectOneLog(
      warn,
      'Address not found, redirected',
      { addressId: 'no-such-address' },
      ctx
    )
  })
})

describe('choosing a category on the add page', () => {
  it('refuses no category with the page words', () => {
    const { ctx, result } = chosenCategory(undefined)

    expect(result.ok).toBe(false)
    expect(result.errors.addressCategory).toEqual({
      text: ctx.page.content.text.errors.addressCategory,
      href: '#address-category'
    })
  })

  it('opens find address for a category found by postcode, storing its default type', () => {
    const { ctx, result } = chosenCategory(UK_ADDRESS_CATEGORY)

    expect(result).toEqual({ redirect: signIn.pageAddressOf('find-address') })
    expect(ctx.data).toMatchObject(ukCategorySession())
  })

  it('opens the address details for the origin category', () => {
    const { result } = chosenCategory('origin-and-consignor')

    expect(result).toEqual({
      redirect: signIn.pageAddressOf('address-book-lookup')
    })
  })

  it('opens the transporter add page for the transporter category', () => {
    const { result } = chosenCategory('transporter')

    expect(result).toEqual({
      redirect: signIn.pageAddressOf('transporter-add')
    })
  })
})

describe('the address details for a chosen category', () => {
  afterEach(() => vi.restoreAllMocks())

  const posted = {
    addressBookManualNameOrOrganisation: 'Hill Farm',
    addressBookManualAddressLine1: '14 HOLME VALE',
    addressBookManualTownOrCity: 'ROSSENDALE',
    addressBookManualPostcode: POSTCODE_WITH_ADDRESSES,
    addressBookManualCountry: 'United Kingdom',
    addressBookManualEmail: 'hill@example.com',
    addressBookManualPhone: '01706 000000'
  }

  it('offers the uses of the category, with no search', () => {
    const ctx = signIn.contextForPage('address-book-lookup', {
      data: ukCategorySession()
    })
    const model = {}

    addressBookLookupPage.get(ctx, model)

    const words = ctx.page.content.text
    expect(model.useItems.map(({ text }) => text)).toEqual([
      words.uses.options['place-of-destination'],
      words.uses.options.consignee,
      words.uses.options.importer
    ])
    expect(model.searchOptionsJson).toBe('')
  })

  it('refuses no use with the page words', () => {
    const ctx = signIn.contextForPage('address-book-lookup', {
      data: ukCategorySession(),
      body: posted
    })

    const outcome = addressBookLookupPage.validate(ctx)

    expect(outcome.ok).toBe(false)
    expect(outcome.errors.addressUses).toEqual({
      text: ctx.page.content.text.errors.addressUses,
      href: '#address-use-place-of-destination'
    })
  })

  it('asks for the found address with the found address words, no county, in the home country only', () => {
    const ctx = signIn.contextForPage('address-book-lookup', {
      data: ukCategorySession()
    })
    const model = {}

    addressBookLookupPage.get(ctx, model)

    expect(model.addressFieldWords).toEqual(
      ctx.page.content.text.foundAddressFields
    )
    expect(model.omitsCounty).toBe(true)
    expect(model.countryItems).toEqual([
      { value: 'United Kingdom', text: 'United Kingdom', selected: true }
    ])
  })

  it('asks for the address of a category not found by postcode with the category words, no county, and the country prompt chosen before any country', () => {
    const ctx = signIn.contextForPage('address-book-lookup', {
      data: {
        addressBookAddressCategory: 'origin-and-consignor',
        addressBookAddressType: 'place-of-origin'
      }
    })
    const model = {}

    addressBookLookupPage.get(ctx, model)

    const fieldWords = ctx.page.content.text.categoryAddressFields
    expect(model.addressFieldWords).toEqual(fieldWords)
    expect(model.omitsCounty).toBe(true)
    expect(model.countryItems[0]).toEqual({
      value: '',
      text: fieldWords.selectCountry,
      selected: true
    })
    expect(model.countryItems.map(({ value }) => value)).toContain('France')
  })

  it('labels an added address with the words of its chosen uses', () => {
    quietInfoLog()
    const ctx = signIn.contextForPage('address-book-lookup', {
      data: {
        addressBookAddressCategory: 'branch',
        addressBookAddressType: 'branch-address'
      },
      body: { ...posted, addressUses: ['branch-address'] }
    })

    submitPage(addressBookLookupPage, ctx)

    expect(firstEntryOf(ctx.data, ctx).typeLabel).toBe(
      ctx.page.content.text.uses.options['branch-address']
    )
  })

  it('ignores the marker the form posts for a group with no use ticked', () => {
    const ctx = signIn.contextForPage('address-book-lookup', {
      data: ukCategorySession(),
      body: { ...posted, addressUses: '_unchecked' }
    })

    const outcome = addressBookLookupPage.validate(ctx)

    expect(outcome.ok).toBe(false)
    expect(outcome.errors.addressUses.text).toBe(
      ctx.page.content.text.errors.addressUses
    )
  })

  it('saves the address with the chosen uses, clears the category, opens the address book on that category and logs once', () => {
    const info = quietInfoLog()
    const ctx = signIn.contextForPage('address-book-lookup', {
      data: ukCategorySession({
        foundAddress: {
          step: 'address-book',
          address: { addressLine1: '14 HOLME VALE' }
        }
      }),
      body: {
        ...posted,
        addressUses: ['_unchecked', 'consignee', 'importer']
      }
    })

    const result = submitPage(addressBookLookupPage, ctx)

    const [added] = ctx.data.addressBookAddedAddresses
    expect(result).toEqual({
      redirect: `${signIn.pageAddressOf('address-book')}?category=${UK_ADDRESS_CATEGORY}`
    })
    expect(added).toMatchObject({
      name: 'Hill Farm',
      types: ['consignee', 'importer']
    })
    expect(ctx.data).toMatchObject({
      addressBookAddressCategory: null,
      foundAddress: null
    })
    expectOneLog(
      info,
      'Address added to the address book',
      { addressId: added.id, addressTypes: ['consignee', 'importer'] },
      ctx
    )
  })
})

describe('the address book pages offering the address designs', () => {
  afterEach(() => vi.restoreAllMocks())

  const importJourney = journeyContext('import-notification')
  const designOptions = { offersAddressDesigns: true }
  const typeChoicePage = addressBookAddPageOf({
    choosesCategory: true,
    ...designOptions
  })
  const detailsPage = addressBookLookupPageOf({
    changesUses: true,
    ...designOptions
  })
  const viewPage = addressBookViewPageOf({ showsUses: true, ...designOptions })
  const deletePage = deleteAddressPageOf({
    summarisesAddress: true,
    ...designOptions
  })
  const listDesignSession = () =>
    addressDesignsSession({ listDesign: 'combined' })
  const mergedSession = () =>
    addressDesignsSession({ addressTypes: true, ...mergeablePairSession() })
  const onAddressPage = (pageId, data) =>
    importJourney.contextForPage(pageId, {
      data,
      query: { addressId: MERGEABLE_PAIR_IDS[0] }
    })

  it("offers the page file's individual types with a list design", () => {
    const ctx = importJourney.contextForPage('address-book-add', {
      data: listDesignSession()
    })

    const items = modelOf(typeChoicePage, ctx).choice.items

    expect(items.map(({ text }) => text)).toEqual(
      importJourney
        .pageWordsOf('address-book-add')
        .individualTypeOptions.map(({ text }) => text)
    )
  })

  it('records the origin category for Consignor and starts the details page with Consignor ticked', () => {
    const data = listDesignSession()
    const choice = importJourney.contextForPage('address-book-add', {
      data,
      body: { addressType: 'consignor' }
    })

    submitPage(typeChoicePage, choice)
    const useItems = modelOf(
      detailsPage,
      importJourney.contextForPage('address-book-lookup', { data })
    ).useItems

    expect(data.addressBookAddressCategory).toBe('origin-and-consignor')
    expect(
      useItems.filter(({ checked }) => checked).map(({ value }) => value)
    ).toEqual(['consignor'])
  })

  it('opens the commercial transporter add page for the commercial transporter type', () => {
    const data = listDesignSession()
    const ctx = importJourney.contextForPage('address-book-add', {
      data,
      body: { addressType: 'commercial-transporter' }
    })

    expect(submitPage(typeChoicePage, ctx)).toEqual({
      redirect: importJourney.pageAddressOf('transporter-add-commercial')
    })
    expect(data.transporterAddType).toBe('commercial')
  })

  it.each([
    ['commercial-transporter', true],
    ['consignor', false]
  ])(
    'records whether the session is adding a transporter from the address book when %s is chosen: %s',
    (addressType, addingTransporterFromAddressBook) => {
      const returningTypeChoicePage = addressBookAddPageOf({
        choosesCategory: true,
        returnsTransportersToAddressBook: true,
        ...designOptions
      })
      const data = listDesignSession()

      submitPage(
        returningTypeChoicePage,
        importJourney.contextForPage('address-book-add', {
          data,
          body: { addressType }
        })
      )

      expect(data.addingTransporterFromAddressBook).toBe(
        addingTransporterFromAddressBook
      )
    }
  )

  it("refuses an unlisted type with the page file's error", () => {
    const ctx = importJourney.contextForPage('address-book-add', {
      data: listDesignSession(),
      body: { addressType: 'packer' }
    })
    vi.spyOn(console, 'warn').mockImplementation(() => {})

    const outcome = submitPage(typeChoicePage, ctx)

    expect(outcome.errors.addressType.text).toBe(
      importJourney.pageWordsOf('address-book-add').errors.addressCategory
    )
  })

  it("shows the merged entry's types on the view and the change page", () => {
    const viewModel = modelOf(
      viewPage,
      onAddressPage('address-book-view', mergedSession())
    )
    const changeModel = modelOf(
      detailsPage,
      onAddressPage('address-book-lookup', mergedSession())
    )
    const { useLabels, usesLabel } =
      importJourney.pageWordsOf('address-book-view')

    expect(viewModel.heading).toBe('Hillside Farm')
    expect(viewModel.summaryRows.at(-1)).toEqual({
      key: { text: usesLabel },
      value: {
        html: `${useLabels['place-of-origin']}<br>${useLabels.consignor}`
      }
    })
    expect(
      changeModel.useItems
        .filter(({ checked }) => checked)
        .map(({ value }) => value)
    ).toEqual(['place-of-origin', 'consignor'])
  })

  it("deletes the merged entry, leaving the group's other record as its own entry", () => {
    quietInfoLog()
    const data = mergedSession()
    const ctx = onAddressPage('delete-address', data)

    expect(modelOf(deletePage, ctx).summaryRows[0].lines[0]).toBe(
      'Hillside Farm'
    )
    submitPage(deletePage, ctx)
    const left = addressBookEntries(
      data,
      importJourney.pageWordsOf('address-book'),
      { mergesAddressTypes: true }
    ).filter(({ name }) => name === 'Hillside Farm')

    expect(left.map(({ id, types }) => ({ id, types }))).toEqual([
      { id: MERGEABLE_PAIR_IDS[1], types: ['consignor'] }
    ])
    expect(data.addressBookSuccessMessage).toEqual({
      kind: 'deleted',
      name: 'Hillside Farm'
    })
  })
})

describe('the address details page adding for a section', () => {
  afterEach(() => vi.restoreAllMocks())

  it("saves the consignor section's address as a consignor with the town and postcode on their own lines and chooses it for the section with the designed form", () => {
    quietInfoLog()
    const { ctx, result } = submitted(
      'address-book-lookup',
      addressBookLookupPage,
      {
        body: { ...manualPosted, action: 'continue' },
        query: { from: 'consignor-or-exporter' }
      }
    )

    const [added] = ctx.data.addressBookAddedAddresses
    expect(added.types).toEqual(['consignor'])
    expect(added.addressLines).toEqual(['1 High Street', 'Leeds', 'LS1 1AA'])
    expect(ctx.data.consignorAddressId).toBe(added.id)
    expect(result).toEqual({
      redirect: pickerAddressOfSection(ctx.journey, 'consignor-or-exporter')
    })
  })
})

describe('the address details page in its as-built form', () => {
  afterEach(() => vi.restoreAllMocks())

  const asBuilt = journeyContext('first-notification-as-built')
  const asBuiltLookupPage = addressBookLookupPageOf({
    detailsForm: 'as-built',
    opensFindAddress: false
  })
  const words = asBuilt.pageWordsOf('address-book-lookup')

  const asBuiltContext = (options) =>
    asBuilt.contextForPage('address-book-lookup', { data: {}, ...options })

  const submittedAsBuilt = (options) => {
    const ctx = asBuiltContext(options)
    return { ctx, result: submitPage(asBuiltLookupPage, ctx) }
  }

  it.each([
    ['place-of-origin', 'Place of origin', ['consignor']],
    ['consignee', 'Consignee', ['importer', 'place-of-destination']]
  ])(
    'adds for the %s section with the caption, marked as adding for a section, every manual field, its other uses and the hint naming its own use',
    (sectionId, useLabel, otherUses) => {
      const model = modelOf(
        asBuiltLookupPage,
        asBuiltContext({ query: { from: sectionId } })
      )

      expect(model).toMatchObject({
        caption: words.caption,
        addsForSection: true,
        addsFromAddressBookAsBuilt: false,
        offersSearch: false,
        isManualShown: true,
        addressFieldWords: words.manualFields,
        omitsCounty: false,
        usesHint: words.sectionAdd.uses.hint.replace('{use}', useLabel),
        cancelHref: asBuilt.pageAddressOf('notification-hub'),
        backHref: pickerAddressOfSection(asBuiltContext().journey, sectionId)
      })
      expect(model.useItems).toEqual(
        otherUses.map((use) => ({
          value: use,
          text: words.sectionAdd.uses.options[use],
          checked: false
        }))
      )
    }
  )

  it('saves and selects for the consignor section with the section’s own use then the ticked use and the town and postcode on one line, chooses it, returns to the picker and logs once', () => {
    const info = quietInfoLog()
    const { ctx, result } = submittedAsBuilt({
      body: {
        ...manualPosted,
        addressUses: ['place-of-origin'],
        action: 'select'
      },
      query: { from: 'consignor-or-exporter' }
    })

    const [added] = ctx.data.addressBookAddedAddresses
    expect(added.types).toEqual(['consignor', 'place-of-origin'])
    expect(added.addressLines).toEqual(['1 High Street', 'Leeds, LS1 1AA'])
    expect(ctx.data.consignorAddressId).toBe(added.id)
    expect(ctx.data.consignmentAddressSuccessMessage).toBe('Hill Farm')
    expect(result).toEqual({
      redirect: pickerAddressOfSection(ctx.journey, 'consignor-or-exporter')
    })
    expectOneLog(
      info,
      'Address added for a section',
      {
        sectionId: 'consignor-or-exporter',
        addressId: added.id,
        notificationReference: null,
        chosenForSection: true
      },
      ctx
    )
  })

  it("saves without choosing, leaving the section's address as it was, returns to the picker with the success message and logs once", () => {
    const info = quietInfoLog()
    const earlierAddress = {
      name: 'Origin Farm',
      addressLines: ['1 Farm Lane'],
      country: 'Ireland'
    }
    const { ctx, result } = submittedAsBuilt({
      data: {
        placeOfOriginAddressId: 'origin-farm',
        placeOfOriginAddress: earlierAddress
      },
      body: { ...manualPosted, action: 'return' },
      query: { from: 'place-of-origin' }
    })

    const [added] = ctx.data.addressBookAddedAddresses
    expect(added.types).toEqual(['place-of-origin'])
    expect(ctx.data.placeOfOriginAddressId).toBe('origin-farm')
    expect(ctx.data.placeOfOriginAddress).toEqual(earlierAddress)
    expect(ctx.data.consignmentAddressSuccessMessage).toBe('Hill Farm')
    expect(result).toEqual({
      redirect: pickerAddressOfSection(ctx.journey, 'place-of-origin')
    })
    expectOneLog(
      info,
      'Address added for a section',
      {
        sectionId: 'place-of-origin',
        addressId: added.id,
        notificationReference: null,
        chosenForSection: false
      },
      ctx
    )
  })

  it('adds from the address book after the destination group with its uses unticked under the found legend, every manual field and a cancel link to the address book', () => {
    const model = modelOf(
      asBuiltLookupPage,
      asBuiltContext({
        data: {
          addressBookAddressCategory: UK_ADDRESS_CATEGORY,
          addressBookAddressType: 'place-of-destination'
        }
      })
    )

    expect(model).toMatchObject({
      caption: words.caption,
      addsForSection: false,
      addsFromAddressBookAsBuilt: true,
      offersSearch: false,
      addressFieldWords: words.manualFields,
      omitsCounty: false,
      usesFieldset: { legend: words.uses.legendFound, hint: words.uses.hint },
      cancelHref: asBuilt.pageAddressOf('address-book'),
      cancelText: words.cancel.addressBook,
      backHref: asBuilt.pageAddressOf('address-book-add')
    })
    expect(
      model.useItems.map(({ value, checked }) => ({ value, checked }))
    ).toEqual([
      { value: 'place-of-destination', checked: false },
      { value: 'consignee', checked: false },
      { value: 'importer', checked: false }
    ])
  })
})
