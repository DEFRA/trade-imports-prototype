import { afterEach, describe, expect, it, vi } from 'vitest'
import {
  expectOneLog,
  journeyContext,
  quietInfoLog
} from '../../../test-support/converted-journey-context'

const {
  addressBookListDesignOf,
  addressReadOptionsFor,
  applyDesignChoices,
  followsAddressTypesDesign,
  isAddressTypesDesignOn,
  isTransporterTypeFlowOn,
  listDesignFor,
  switchTransporterTypeFlowOn
} = require('./design-switches')

const { contextForPage } = journeyContext('import-notification')

const homeWith = ({ data = {}, query = {} } = {}) =>
  contextForPage('home', {
    data: { notificationReference: 'GBN-1', ...data },
    query
  })

describe('the design switches', () => {
  afterEach(() => vi.restoreAllMocks())

  const designsOff = {
    transporterTypeFlow: false,
    addressBookDesign: null,
    addressTypesDesign: false
  }

  it.each([
    ['transporter-design', 'new', designsOff, isTransporterTypeFlowOn, true],
    [
      'transporter-design',
      'original',
      { transporterTypeFlow: true },
      isTransporterTypeFlowOn,
      false
    ],
    [
      'address-book-design',
      'combined',
      { addressBookDesign: 'transporters-tab' },
      addressBookListDesignOf,
      'combined'
    ],
    [
      'address-book-design',
      'transporters-tab',
      { addressBookDesign: 'combined' },
      addressBookListDesignOf,
      'transporters-tab'
    ],
    [
      'address-book-design',
      'original',
      { addressBookDesign: 'combined' },
      addressBookListDesignOf,
      ''
    ],
    ['address-types', 'inferred', designsOff, isAddressTypesDesignOn, true],
    [
      'address-types',
      'original',
      { addressTypesDesign: true },
      isAddressTypesDesignOn,
      false
    ]
  ])(
    'sets ?%s=%s on the session and logs the choice once',
    (designSwitch, choice, startingData, readerOf, read) => {
      const info = quietInfoLog()
      const ctx = homeWith({
        data: startingData,
        query: { [designSwitch]: choice }
      })

      applyDesignChoices(ctx)

      expect(readerOf(ctx.data)).toBe(read)
      expectOneLog(
        info,
        'Design switched for the session',
        { notificationReference: 'GBN-1', designSwitch, choice },
        ctx
      )
    }
  )

  it.each([
    [false, false, false],
    [false, true, false],
    [true, false, false],
    [true, true, true]
  ])(
    'follows the address types design when the page offers the address designs (%s) and the session has the design on (%s): %s',
    (offersAddressDesigns, designIsOn, follows) => {
      expect(
        followsAddressTypesDesign(
          { addressTypesDesign: designIsOn },
          { offersAddressDesigns }
        )
      ).toBe(follows)
    }
  )

  it.each([
    [false, true, false],
    [true, false, false],
    [true, true, true]
  ])(
    'reads the address book with merged address types when the page offers the address designs (%s) and the session has the design on (%s): %s',
    (offersAddressDesigns, designIsOn, mergesAddressTypes) => {
      expect(
        addressReadOptionsFor(
          { addressTypesDesign: designIsOn },
          { offersAddressDesigns }
        )
      ).toEqual({ mergesAddressTypes })
    }
  )

  it('shows no list design when the page does not offer the address designs, whatever the session holds', () => {
    expect(
      listDesignFor(
        { addressBookDesign: 'combined' },
        { offersAddressDesigns: false }
      )
    ).toBe('')
  })

  it('shows the session list design when the page offers the address designs', () => {
    expect(
      listDesignFor(
        { addressBookDesign: 'combined' },
        { offersAddressDesigns: true }
      )
    ).toBe('combined')
  })

  it('reads an unknown address book design in the session as the tabbed address book', () => {
    expect(addressBookListDesignOf({ addressBookDesign: 'tabless' })).toBe('')
  })

  it('reads a choice in any letter case and with spaces round it', () => {
    quietInfoLog()
    const ctx = homeWith({ query: { 'address-types': ' Inferred ' } })

    applyDesignChoices(ctx)

    expect(isAddressTypesDesignOn(ctx.data)).toBe(true)
  })

  it.each([
    ['an unknown value', { 'address-book-design': 'tabless' }],
    ['no value', {}]
  ])('leaves every design as it was and logs nothing for %s', (_, query) => {
    const info = quietInfoLog()
    const data = { addressBookDesign: 'transporters-tab' }
    const ctx = homeWith({ data, query })

    applyDesignChoices(ctx)

    expect(addressBookListDesignOf(ctx.data)).toBe('transporters-tab')
    expect(isAddressTypesDesignOn(ctx.data)).toBe(false)
    expect(isTransporterTypeFlowOn(ctx.data)).toBe(false)
    expect(info).not.toHaveBeenCalled()
  })

  it('applies every design a query names', () => {
    const info = quietInfoLog()
    const ctx = homeWith({
      query: {
        'transporter-design': 'original',
        'address-book-design': 'combined',
        'address-types': 'inferred'
      }
    })

    applyDesignChoices(ctx)

    expect(isTransporterTypeFlowOn(ctx.data)).toBe(false)
    expect(addressBookListDesignOf(ctx.data)).toBe('combined')
    expect(isAddressTypesDesignOn(ctx.data)).toBe(true)
    expect(info).toHaveBeenCalledTimes(3)
  })

  it('switches the transporter type flow on and logs it once', () => {
    const info = quietInfoLog()
    const ctx = homeWith()

    switchTransporterTypeFlowOn(ctx)

    expect(isTransporterTypeFlowOn(ctx.data)).toBe(true)
    expectOneLog(
      info,
      'Design switched for the session',
      {
        notificationReference: 'GBN-1',
        designSwitch: 'transporter-design',
        choice: 'new'
      },
      ctx
    )
  })
})
