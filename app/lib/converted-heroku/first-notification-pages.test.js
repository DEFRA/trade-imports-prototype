import { afterEach, describe, expect, it, vi } from 'vitest'
import {
  FIRST_NOTIFICATION_PAGE_IDS,
  hookedPageIdsOf,
  journeyContext,
  modelOf,
  quietInfoLog,
  recordedResponse,
  recordedRoutes,
  submitPage
} from '../../../test-support/converted-journey-context'
import { loadJourney } from '../journey-engine/loader'

const {
  firstNotificationPageHooksOf,
  startAddressOf
} = require('./first-notification-pages')
const {
  CHED_REFERENCE_FORMAT,
  GBN_REFERENCE_FORMAT
} = require('./draft-reference')
const { ADDING_TRANSPORTER_FROM_ADDRESS_BOOK_KEY } = require('./transporters')

const JOURNEY_ID = 'first-notification-as-built'

const hooksWith = (options) =>
  firstNotificationPageHooksOf({
    asksForContactAddress: true,
    addButtonBesideHeading: false,
    addressBookForm: 'designed',
    reviewLayout: 'by-part',
    recordHeaderForm: 'none',
    linksBelowAddress: false,
    ...options
  })
const hooks = hooksWith({})
const {
  contextWith,
  contextForPage,
  viewContextForPage,
  pageAddressOf,
  pageWordsOf
} = journeyContext(JOURNEY_ID)

afterEach(() => {
  vi.restoreAllMocks()
})

describe('#firstNotificationPageHooksOf', () => {
  it('holds the hooks of the pages from the origin of the import to the submitted page, with the transporter add pages, the address picker, the CPH number and permanent address pages, the overview, the contact address page, the dashboard and the address book pages', () => {
    expect(hookedPageIdsOf(hooks)).toEqual(FIRST_NOTIFICATION_PAGE_IDS)
  })

  it('writes a GBN draft reference on a page of a notification with none', () => {
    const ctx = contextWith({ data: {} })

    hooks.context(ctx)

    expect(ctx.data.notificationReference).toMatch(
      new RegExp(`^${GBN_REFERENCE_FORMAT.source}$`)
    )
  })

  it.each([
    ['no reference', {}],
    ['a GBN reference', { notificationReference: 'GBN-AG-26-ABC123' }]
  ])(
    'writes a CHEDA draft reference on a page of a notification with %s, given the CHED format',
    (_, data) => {
      const ctx = contextWith({ data })

      hooksWith({ referenceFormat: CHED_REFERENCE_FORMAT }).context(ctx)

      expect(ctx.data.notificationReference).toMatch(
        new RegExp(`^${CHED_REFERENCE_FORMAT.source}$`)
      )
      expect(ctx.data.notificationReference).toMatch(/ - CHEDA$/)
    }
  )

  it('gives the journey start address as its base path followed by /start and registers its start route there', () => {
    const journey = loadJourney(JOURNEY_ID)
    const { router, registered } = recordedRoutes()

    const routes = hooks.routes(router, journey)

    expect(startAddressOf(journey)).toBe(`${journey.basePath}/start`)
    expect(routes).toEqual({ START_NOTIFICATION: startAddressOf(journey) })
    expect([...registered.keys()]).toEqual([`GET ${startAddressOf(journey)}`])
  })

  it("clears the journey's session keys apart from those kept across notifications, and opens its start page from the start address", () => {
    const journey = loadJourney(JOURNEY_ID)
    const { router, handlerOf } = recordedRoutes()
    hooks.routes(router, journey)
    const data = Object.fromEntries(
      journey.session.map((key) => [key, `${key} answer`])
    )
    const res = recordedResponse()

    handlerOf('GET', startAddressOf(journey))({ session: { data } }, res)

    expect(res.redirects).toEqual([journey.byId.get(journey.start).path])
    expect(
      journey.session.filter((key) => data[key] === `${key} answer`)
    ).toEqual([
      'addressBookAddedAddresses',
      'submittedNotifications',
      'draftNotifications'
    ])
  })

  it.each(['transporter-add-private', 'transporter-add-commercial'])(
    "returns to the journey's dashboard page when %s is cancelled",
    async (pageId) => {
      quietInfoLog()
      const ctx = viewContextForPage(pageId, { body: { action: 'cancel' } })

      const { value } = await hooks[pageId].validate(ctx)
      const outcome = hooks[pageId].process(ctx, value)

      expect(outcome).toEqual({ redirect: pageAddressOf('dashboard') })
    }
  )

  const notificationCompleteWith = ({ asksForContactAddress }) => {
    const ctx = contextForPage('roles-and-addresses')
    submitPage(hooksWith({ asksForContactAddress })['roles-and-addresses'], ctx)
    return ctx.data.notificationComplete
  }

  it('marks a notification with every part but a contact address complete when no contact address is asked for', () => {
    expect(notificationCompleteWith({ asksForContactAddress: false })).toBe(
      true
    )
  })

  it('leaves a notification with every part but a contact address incomplete when a contact address is asked for', () => {
    expect(notificationCompleteWith({ asksForContactAddress: true })).toBe(
      false
    )
  })

  it("offers to create a new notification from the submitted page at the journey's start address", () => {
    const ctx = contextForPage('notification-submitted')

    const model = modelOf(hooks['notification-submitted'], ctx)

    expect(model.startNotificationAddress).toBe(startAddressOf(ctx.journey))
    expect(model.dashboardAddress).toBe(pageAddressOf('dashboard'))
  })

  it.each([true, false])(
    'puts Add a new address beside the address picker heading as the option asks: %s',
    (addButtonBesideHeading) => {
      const ctx = viewContextForPage('consignment-address-select', {
        query: { section: 'place-of-origin' }
      })

      const model = modelOf(
        hooksWith({ addButtonBesideHeading })['consignment-address-select'],
        ctx
      )

      expect(model.addButtonBesideHeading).toBe(addButtonBesideHeading)
    }
  )

  it.each(['designed', 'as-built'])(
    "opens the journey's own address details page with the section from the address picker's Add a new address, with the %s address book",
    (addressBookForm) => {
      const ctx = viewContextForPage('consignment-address-select', {
        query: { section: 'place-of-origin' }
      })

      const model = modelOf(
        hooksWith({ addressBookForm })['consignment-address-select'],
        ctx
      )

      expect(model.addAddressHref).toBe(
        `${pageAddressOf('address-book-lookup')}?from=place-of-origin`
      )
    }
  )

  it('opens the address the address picker declares under its Add a new address words, with the section, given the declared link', () => {
    const declaringJourney = journeyContext('live-animals-research-round-1')
    const ctx = declaringJourney.viewContextForPage(
      'consignment-address-select',
      { query: { section: 'place-of-origin' } }
    )
    const declaredLink = declaringJourney
      .pageLinksOf('consignment-address-select')
      .find(
        ({ text }) =>
          text ===
          declaringJourney.pageWordsOf('consignment-address-select').addAddress
      )

    const model = modelOf(
      hooksWith({ addAddressThrough: 'declared-link' })[
        'consignment-address-select'
      ],
      ctx
    )

    expect(model.addAddressHref).toBe(
      `${declaredLink.goto}?from=place-of-origin`
    )
  })
})

describe('the address book form', () => {
  it("offers the journey's address types on the add page with the designed address book", () => {
    const ctx = viewContextForPage('address-book-add', { data: {} })

    const model = modelOf(
      hooksWith({ addressBookForm: 'designed' })['address-book-add'],
      ctx,
      { loadsFirst: true }
    )

    expect(
      model.choice.items.map(({ value, divider }) => value ?? divider)
    ).toEqual(
      ctx.page.content.text.addressTypeOptions.map(
        ({ value, divider }) => value ?? divider
      )
    )
  })

  it('opens the address details page, not find address, for the destination, consignee and importer group with the as-built address book', () => {
    const data = {}
    const page = hooksWith({ addressBookForm: 'as-built' })['address-book-add']
    const ctx = viewContextForPage('address-book-add', {
      data,
      body: { addressCategory: 'destination-consignee-importer' }
    })
    page.load(ctx)

    const outcome = submitPage(page, ctx)

    expect(outcome).toEqual({ redirect: pageAddressOf('address-book-lookup') })
    expect(data.addressBookAddressCategory).toBe(
      'destination-consignee-importer'
    )
  })

  it("returns a transporter cancelled while adding from the address book to the address book, under the page file's Cancel words, with the as-built address book", async () => {
    quietInfoLog()
    const page = hooksWith({ addressBookForm: 'as-built' })[
      'transporter-add-private'
    ]
    const ctx = viewContextForPage('transporter-add-private', {
      data: { [ADDING_TRANSPORTER_FROM_ADDRESS_BOOK_KEY]: true },
      body: { action: 'cancel' }
    })

    const model = modelOf(page, ctx)
    const { value } = await page.validate(ctx)
    const outcome = page.process(ctx, value)

    expect(model.cancelText).toBe(pageWordsOf('transporter-add-private').cancel)
    expect(outcome).toEqual({
      redirect: `${pageAddressOf('address-book')}?category=transporter`
    })
  })
})
