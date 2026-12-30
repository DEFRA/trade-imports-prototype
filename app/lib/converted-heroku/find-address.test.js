import { afterEach, describe, expect, it, vi } from 'vitest'
import {
  expectOneLog,
  journeyContext,
  ukCategorySession,
  quietInfoLog
} from '../../../test-support/converted-journey-context'
import {
  ADDRESSES_AT_POSTCODE,
  POSTCODE_WITH_ADDRESSES,
  POSTCODE_WITHOUT_ADDRESSES
} from '../../../tests/e2e/helpers/postcode-lookup'

const { addressBookLookupPageOf } = require('./address-book-lookup')
const { findAddressPage, findAddressSelectPage } = require('./find-address')
const { filled } = require('./filled-text')

const { contextForPage, pageAddressOf } = journeyContext('sign-in-to-dashboard')

describe('the find address page', () => {
  afterEach(() => vi.restoreAllMocks())

  it('redirects to the add page and warns once when the category is not found by postcode', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
    const ctx = contextForPage('find-address', {
      data: { addressBookAddressCategory: 'origin-and-consignor' }
    })

    const result = findAddressPage.load(ctx)

    expect(result).toEqual({ redirect: pageAddressOf('address-book-add') })
    expectOneLog(
      warn,
      'Find address opened for a step not found by postcode, redirected to its step',
      { addressCategory: 'origin-and-consignor', sectionId: null },
      ctx
    )
  })

  it.each([
    ['', 'postcodeMissing'],
    ['BB4', 'postcodeInvalid']
  ])('refuses the postcode %j with the page words', (postcode, errorKey) => {
    const ctx = contextForPage('find-address', {
      data: ukCategorySession(),
      body: { findAddressPostcode: postcode }
    })

    const outcome = findAddressPage.validate(ctx)

    expect(outcome.ok).toBe(false)
    expect(outcome.errors.findAddressPostcode.text).toBe(
      ctx.page.content.text.errors[errorKey]
    )
  })

  it('stores a full postcode and opens the results page', () => {
    const ctx = contextForPage('find-address', {
      data: ukCategorySession(),
      body: { findAddressPostcode: 'bb44af' }
    })

    const result = findAddressPage.process(
      ctx,
      findAddressPage.validate(ctx).value
    )

    expect(ctx.data.findAddressPostcode).toBe(POSTCODE_WITH_ADDRESSES)
    expect(result).toEqual({ redirect: pageAddressOf('find-address-select') })
  })
  it('opened from the address book, says it adds no address for a notification section', () => {
    const ctx = contextForPage('find-address', { data: ukCategorySession() })
    const model = {}

    findAddressPage.get(ctx, model)

    expect(model.addsForSection).toBe(false)
  })
})

describe('the find address results page', () => {
  afterEach(() => vi.restoreAllMocks())

  it('lists the addresses found at the chosen postcode after their count', async () => {
    const ctx = contextForPage('find-address-select', {
      data: ukCategorySession({ findAddressPostcode: POSTCODE_WITH_ADDRESSES })
    })
    const model = {}

    await findAddressSelectPage.get(ctx, model)

    const words = ctx.page.content.text
    expect(model.heading).toBe(words.headings.found)
    expect(model.addressItems.map(({ text }) => text)).toEqual([
      filled(words.addressCount.many, { count: ADDRESSES_AT_POSTCODE.length }),
      ...ADDRESSES_AT_POSTCODE.map(
        (address) => `${address}, ${POSTCODE_WITH_ADDRESSES}`
      )
    ])
  })

  it('names the postcode in the heading when no address is found', async () => {
    const ctx = contextForPage('find-address-select', {
      data: ukCategorySession({
        findAddressPostcode: POSTCODE_WITHOUT_ADDRESSES
      })
    })
    const model = {}

    await findAddressSelectPage.get(ctx, model)

    expect(model.heading).toBe(
      filled(ctx.page.content.text.headings.none, {
        postcode: POSTCODE_WITHOUT_ADDRESSES
      })
    )
    expect(model.hasAddresses).toBe(false)
  })

  it('redirects to find address and warns once when no postcode is chosen', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
    const ctx = contextForPage('find-address-select', {
      data: ukCategorySession()
    })

    const result = await findAddressSelectPage.load(ctx)

    expect(result).toEqual({ redirect: pageAddressOf('find-address') })
    expectOneLog(
      warn,
      'No postcode chosen to find addresses at, redirected',
      {},
      ctx
    )
  })

  it('refuses no chosen address with the page words', async () => {
    const ctx = contextForPage('find-address-select', {
      data: ukCategorySession({ findAddressPostcode: POSTCODE_WITH_ADDRESSES }),
      body: { foundAddressId: '' }
    })

    const outcome = await findAddressSelectPage.validate(ctx)

    expect(outcome.ok).toBe(false)
    expect(outcome.errors.foundAddressId.text).toBe(
      ctx.page.content.text.errors.addressNotChosen
    )
  })

  it('returns the chosen address to the address details, filled in, and logs once', async () => {
    const info = quietInfoLog()
    const ctx = contextForPage('find-address-select', {
      data: ukCategorySession({ findAddressPostcode: POSTCODE_WITH_ADDRESSES }),
      body: { foundAddressId: '0' }
    })

    const outcome = await findAddressSelectPage.validate(ctx)
    const result = findAddressSelectPage.process(ctx, outcome.value)

    expect(result).toEqual({ redirect: pageAddressOf('address-book-lookup') })
    expect(ctx.data.foundAddress).toMatchObject({
      step: 'address-book',
      address: {
        addressLine1: '14 HOLME VALE',
        townOrCity: 'ROSSENDALE',
        postcode: POSTCODE_WITH_ADDRESSES
      }
    })
    expectOneLog(
      info,
      'Found address chosen, returned to the address details',
      { postcode: POSTCODE_WITH_ADDRESSES, returnedTo: 'address-book-lookup' },
      ctx
    )

    const detailsModel = {}
    addressBookLookupPageOf().get(
      contextForPage('address-book-lookup', { data: ctx.data }),
      detailsModel
    )
    expect(detailsModel.manualAddress).toMatchObject({
      addressLine1: '14 HOLME VALE',
      postcode: POSTCODE_WITH_ADDRESSES
    })
    expect(detailsModel.backLink).toBe(pageAddressOf('find-address'))
  })
})

describe('the find address pages opened from a picker section', () => {
  afterEach(() => vi.restoreAllMocks())

  const sectionQuery = { section: 'consignee' }
  const sectionAddressOf = (pageId) =>
    `${pageAddressOf(pageId)}?section=consignee`

  it('names the section in the heading and returns to its picker or the notification overview', () => {
    const ctx = contextForPage('find-address', {
      data: {},
      query: sectionQuery
    })
    const model = {}

    findAddressPage.get(ctx, model)

    const words = ctx.page.content.text
    expect(findAddressPage.load(ctx)).toBeUndefined()
    expect(model).toMatchObject({
      heading: words.headings.sections.consignee,
      formAction: sectionAddressOf('find-address'),
      backLink: `${pageAddressOf('consignment-address-select')}?section=consignee`,
      manualHref: sectionAddressOf('consignment-add-address'),
      cancelHref: pageAddressOf('notification-hub'),
      cancelText: words.cancel.notification,
      addsForSection: true
    })
  })

  it('redirects to the picker and warns once for a section not found by postcode', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
    const ctx = contextForPage('find-address', {
      data: {},
      query: { section: 'place-of-origin' }
    })

    const result = findAddressPage.load(ctx)

    expect(result).toEqual({
      redirect: `${pageAddressOf('consignment-address-select')}?section=place-of-origin`
    })
    expectOneLog(
      warn,
      'Find address opened for a step not found by postcode, redirected to its step',
      { addressCategory: null, sectionId: 'place-of-origin' },
      ctx
    )
  })

  it('keeps the section on the way to the results', () => {
    const ctx = contextForPage('find-address', {
      data: {},
      query: sectionQuery,
      body: { findAddressPostcode: 'bb44af' }
    })

    const result = findAddressPage.process(
      ctx,
      findAddressPage.validate(ctx).value
    )

    expect(result).toEqual({
      redirect: sectionAddressOf('find-address-select')
    })
  })

  it('returns the chosen address to the section add address page and logs once', async () => {
    const info = quietInfoLog()
    const ctx = contextForPage('find-address-select', {
      data: { findAddressPostcode: POSTCODE_WITH_ADDRESSES },
      query: sectionQuery,
      body: { foundAddressId: '0' }
    })

    const outcome = await findAddressSelectPage.validate(ctx)
    const result = findAddressSelectPage.process(ctx, outcome.value)

    expect(result).toEqual({
      redirect: sectionAddressOf('consignment-add-address')
    })
    expect(ctx.data.foundAddress).toMatchObject({
      step: 'consignee',
      address: { addressLine1: '14 HOLME VALE' }
    })
    expectOneLog(
      info,
      'Found address chosen, returned to the address details',
      {
        postcode: POSTCODE_WITH_ADDRESSES,
        returnedTo: 'consignment-add-address'
      },
      ctx
    )
  })
})
