import { afterEach, describe, expect, it, vi } from 'vitest'
import { expectOneLog } from '../../../test-support/converted-journey-context'
import {
  contextForPage,
  expectUnlistedAnswerWarning,
  pageAddressOf
} from '../../../test-support/heroku-first-notification-context'

const { addressBookPage } = require('./address-book')
const { addressBookAddPage } = require('./address-book-add')
const { addressBookLookupPage } = require('./address-book-lookup')
const { addressBookViewPage } = require('./address-book-view')
const { deleteAddressPage } = require('./delete-address')
const {
  addressBookEntries,
  addEntry
} = require('../converted-heroku/address-book-entries')
const { filled } = require('../converted-heroku/filled-text')
const { pickerAddressOfSection } = require('./picker-address')
const realData = require('../converted-heroku/real-data')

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

const firstEntryOf = (data, ctx) =>
  addressBookEntries(data, ctx.page.content.text)[0]

const submitted = (pageId, page, options) => {
  const ctx = contextForPage(pageId, { data: {}, ...options })
  const outcome = page.validate(ctx)
  return {
    ctx,
    outcome,
    result: outcome.ok ? page.process(ctx, outcome.value) : undefined
  }
}

describe('the address book page', () => {
  afterEach(() => vi.restoreAllMocks())

  it('lists the first entries and shows the banner once with the name', () => {
    const data = {
      addressBookSuccessMessage: { kind: 'deleted', name: 'ACME' }
    }
    const ctx = contextForPage('address-book', { data })
    const model = {}

    addressBookPage.get(ctx, model)

    expect(model.rows).toHaveLength(8)
    expect(model.successMessage).toBe(
      filled(ctx.page.content.text.banner.deleted, { name: 'Acme' })
    )
    const second = {}
    addressBookPage.get(ctx, second)
    expect(second.successMessage).toBe('')
  })

  it('offers each row the view page for its id', () => {
    const ctx = contextForPage('address-book', { data: {} })
    const model = {}

    addressBookPage.get(ctx, model)

    expect(model.rows[0].viewHref).toBe(
      `${pageAddressOf('address-book-view')}?addressId=${model.rows[0].id}`
    )
  })
})

describe('the add page', () => {
  afterEach(() => vi.restoreAllMocks())

  it('stores a listed type', () => {
    const { ctx } = submitted('address-book-add', addressBookAddPage, {
      body: { addressType: 'consignee' }
    })

    expect(ctx.data.addressBookAddressType).toBe('consignee')
  })

  it('stores no type and logs nothing when none is chosen', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
    const { ctx } = submitted('address-book-add', addressBookAddPage, {
      body: {}
    })

    expect(ctx.data.addressBookAddressType).toBeNull()
    expect(warn).not.toHaveBeenCalled()
  })

  it('stores no type and warns once for an unlisted type', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
    const { ctx } = submitted('address-book-add', addressBookAddPage, {
      body: { addressType: 'not-a-type' }
    })

    expect(ctx.data.addressBookAddressType).toBeNull()
    expectUnlistedAnswerWarning(warn, 'addressType', ctx)
  })

  it('clears the chosen type on opening', () => {
    const data = { addressBookAddressType: 'consignee' }

    addressBookAddPage.load(contextForPage('address-book-add', { data }))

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
    const model = { values: { nameOrOrganisation: 'Hill Farm' } }

    addressBookLookupPage.get(ctx, model)

    expect(model.isManualShown).toBe(true)
  })

  it('refuses a missing required field with the page words', () => {
    const { outcome, ctx } = submitted(
      'address-book-lookup',
      addressBookLookupPage,
      {
        data: { addressBookAddressType: 'consignee' },
        body: { ...manualPosted, addressBookManualPostcode: '' }
      }
    )

    expect(outcome.ok).toBe(false)
    expect(outcome.errors.addressBookManualPostcode.text).toBe(
      ctx.page.content.text.errors.postcode
    )
  })

  it('adds the entry first, clears the type and goes to the address book with the name for the banner', () => {
    const info = vi.spyOn(console, 'info').mockImplementation(() => {})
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
      { addressId: added.id },
      ctx
    )
  })

  it('chooses the new address for the picker section it came from and returns to the picker', () => {
    vi.spyOn(console, 'info').mockImplementation(() => {})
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
    vi.spyOn(console, 'info').mockImplementation(() => {})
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
    vi.spyOn(console, 'info').mockImplementation(() => {})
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
      const info = vi.spyOn(console, 'info').mockImplementation(() => {})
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

describe('the delete page', () => {
  afterEach(() => vi.restoreAllMocks())

  const deleted = (data, addressId) => {
    const ctx = contextForPage('delete-address', {
      data,
      query: { addressId }
    })
    const outcome = deleteAddressPage.validate(ctx)
    return { ctx, result: deleteAddressPage.process(ctx, outcome.value) }
  }

  it('removes an added entry, goes to the address book with the deleted banner and logs once', () => {
    const info = vi.spyOn(console, 'info').mockImplementation(() => {})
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
    vi.spyOn(console, 'info').mockImplementation(() => {})
    const data = {}
    const { id } = firstEntryOf(
      data,
      contextForPage('delete-address', { data })
    )

    deleted(data, id)

    expect(data.addressBookDeletedAddressIds).toEqual([id])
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
