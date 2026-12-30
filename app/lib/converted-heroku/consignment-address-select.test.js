import { afterEach, describe, expect, it, vi } from 'vitest'
import {
  MERGEABLE_PAIR_IDS,
  addressDesignsSession,
  consignorOnlyAddressSession,
  expectOneLog,
  expectUnlistedAnswerWarning,
  journeyContext,
  mergeablePairSession,
  modelOf,
  quietInfoLog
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

const realData = require('./real-data')
const { pickerAddressOfSection } = require('./picker-address')

const consignmentAddressSelectPage = consignmentAddressSelectPageOf()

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
    addAddressThrough: 'section-pages',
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

  it('opens the import notification address book view page with the address id and the return in the query', () => {
    const { model, addressId } = openedPickerOf(
      'import-notification',
      consignmentAddressSelectPageOf({
        addAddressThrough: 'section-pages',
        addButtonBesideHeading: true,
        offersSaveAndReturn: true
      })
    )

    expect(model.addresses[0].viewHref).toBe(
      `${journeyContext('import-notification').pageAddressOf('address-book-view')}?${new URLSearchParams(
        {
          addressId,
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

describe('the picker with the address types design', () => {
  afterEach(() => vi.restoreAllMocks())

  const importJourney = journeyContext('import-notification')
  const designPage = consignmentAddressSelectPageOf({
    offersAddressDesigns: true
  })
  const pickerWords = importJourney.pageWordsOf('consignment-address-select')
  const designSession = (extra = {}) =>
    addressDesignsSession({
      addressTypes: true,
      ...mergeablePairSession(),
      notificationReference: 'GBN-1',
      ...extra
    })
  const onPicker = (
    section,
    { data = designSession(), query = {}, body } = {}
  ) =>
    importJourney.contextForPage('consignment-address-select', {
      data,
      query: { section, ...query },
      body
    })
  const PLACE_OF_ORIGIN_IDS = [MERGEABLE_PAIR_IDS[0], 'origin-farm']
  const CONSIGNOR_ONLY_IDS = [
    'astra-rosales',
    'danish-meat-export-aps',
    'jutland-swine-aps',
    'laiterie-du-nord',
    'nordvik-seafood',
    'alpine-dairy',
    'irish-beef-traders-ltd',
    'iberian-swine-sa'
  ]
  const CONSIGNOR_IDS = [MERGEABLE_PAIR_IDS[0], ...CONSIGNOR_ONLY_IDS]
  const pickerModelOf = (ctx) => modelOf(designPage, ctx)
  const idsOf = (addresses) => addresses.map(({ id }) => id)
  const visibleIdsOf = (model) =>
    idsOf(model.addresses.filter(({ hidden }) => !hidden))
  const hiddenIdsOf = (model) =>
    idsOf(model.addresses.filter(({ hidden }) => hidden))

  it("lists the category's entries with their types, filtered to the section's own type, with the section's intro", () => {
    const model = pickerModelOf(onPicker('place-of-origin'))
    const hillside = model.addresses.find(
      ({ id }) => id === MERGEABLE_PAIR_IDS[0]
    )

    expect(hillside.typeLabels).toEqual(['Place of origin', 'Consignor'])
    expect(model.addressTypesFilter.appliedType).toBe('place-of-origin')
    expect(
      model.addressTypesFilter.typeFilterItems.map(({ value }) => value)
    ).toEqual(['all', 'place-of-origin', 'consignor'])
    expect(visibleIdsOf(model)).toEqual(PLACE_OF_ORIGIN_IDS)
    expect(hiddenIdsOf(model)).toEqual(CONSIGNOR_ONLY_IDS)
    expect(model.resultCounts.visible).toBe(PLACE_OF_ORIGIN_IDS.length)
    expect(model.addressTypesFilter.introParagraphs).toEqual(
      pickerWords.addressTypesDesign.intros['place-of-origin']['live-animals']
    )
  })

  it('keeps the section in the query the Apply filter sends', () => {
    const model = pickerModelOf(onPicker('place-of-origin'))

    expect(model.addressTypesFilter.sectionQuery).toEqual({
      name: 'section',
      value: 'place-of-origin'
    })
  })

  it('shows every type of the category for ?type=all', () => {
    const model = pickerModelOf(
      onPicker('place-of-origin', { query: { type: 'all' } })
    )

    expect(model.addresses.some(({ hidden }) => hidden)).toBe(false)
    expect(model.resultCounts.visible).toBe(model.addresses.length)
  })

  it('applies a type of the section category asked for in ?type=', () => {
    const model = pickerModelOf(
      onPicker('place-of-origin', { query: { type: 'consignor' } })
    )

    expect(model.addressTypesFilter.appliedType).toBe('consignor')
    expect(visibleIdsOf(model)).toEqual(CONSIGNOR_IDS)
  })

  it("applies the section's own type for a ?type= of another category", () => {
    const model = pickerModelOf(
      onPicker('place-of-origin', { query: { type: 'branch-address' } })
    )

    expect(model.addressTypesFilter.appliedType).toBe('place-of-origin')
  })

  it("shows the section's germinal products intro on a germinal products notification", () => {
    const model = pickerModelOf(
      onPicker('place-of-origin', {
        data: designSession({ notificationType: 'germinal-products' })
      })
    )

    expect(model.addressTypesFilter.introParagraphs).toEqual(
      pickerWords.addressTypesDesign.intros['place-of-origin'][
        'germinal-products'
      ]
    )
  })

  it('keeps the search of the Apply filter in the search box and lists only the rows it matches', () => {
    const model = pickerModelOf(
      onPicker('place-of-origin', {
        query: { type: 'all', search: ' Hillside ' }
      })
    )

    expect(model.addressTypesFilter.searchText).toBe('Hillside')
    expect(visibleIdsOf(model)).toEqual([MERGEABLE_PAIR_IDS[0]])
    expect(model.resultCounts.visible).toBe(1)
  })

  it('adds the section type to a chosen address that lacks it, sets the banner and logs once', () => {
    const info = quietInfoLog()
    const data = consignorOnlyAddressSession({ notificationReference: 'GBN-1' })
    const ctx = onPicker('place-of-origin', {
      data,
      body: { addressId: MERGEABLE_PAIR_IDS[1], action: 'continue' }
    })

    designPage.process(ctx, designPage.validate(ctx).value)

    expect(data.addressTypesAddedByChoice).toEqual({
      [MERGEABLE_PAIR_IDS[1]]: ['place-of-origin']
    })
    expect(data.addressTypeAddedBanner).toEqual({
      name: 'Hillside Farm',
      sectionId: 'place-of-origin'
    })
    expectOneLog(
      info,
      'Address type added to an address by choosing it',
      {
        sectionId: 'place-of-origin',
        addressId: MERGEABLE_PAIR_IDS[1],
        notificationReference: 'GBN-1'
      },
      ctx
    )
  })

  it('adds no type to a chosen address that has the section type', () => {
    const data = designSession()
    const ctx = onPicker('place-of-origin', {
      data,
      body: { addressId: MERGEABLE_PAIR_IDS[0], action: 'continue' }
    })

    designPage.process(ctx, designPage.validate(ctx).value)

    expect(data.addressTypesAddedByChoice).toBeUndefined()
    expect(data.placeOfOriginAddressId).toBe(MERGEABLE_PAIR_IDS[0])
  })
})

describe('the type size of consignment address select', () => {
  const pickerModelWith = (options) => {
    const ctx = journeyContext('first-notification-as-built').contextForPage(
      'consignment-address-select',
      { data: {}, query: { section: 'place-of-origin' } }
    )
    const model = {}
    consignmentAddressSelectPageOf(options).get(ctx, model)
    return model
  }

  it('sets the page in its large type when the page set asks for it', () => {
    expect(pickerModelWith({ largeType: true }).largeType).toBe(true)
  })

  it('keeps the page in its standard type by default', () => {
    expect(pickerModelWith().largeType).toBe(false)
  })
})
