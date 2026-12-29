import { afterEach, describe, expect, it, vi } from 'vitest'
import {
  FIRST_NOTIFICATION_PAGE_IDS,
  hookedPageIdsOf,
  journeyContext,
  modelOf,
  quietInfoLog,
  submitPage,
  useFixedClock
} from '../../../test-support/converted-journey-context'

const hooks = require('./hooks')

const {
  completeSession,
  pageAddressOf,
  pageWordsOf,
  sessionWithSubmittedNotifications,
  viewContextForPage
} = journeyContext('first-notification-as-built')

afterEach(() => {
  vi.restoreAllMocks()
})

describe('the first notification as built hooks', () => {
  it("saves and returns from what are you importing to the journey's overview", () => {
    const outcome = submitPage(
      hooks['what-are-you-importing'],
      viewContextForPage('what-are-you-importing', { body: { action: 'hub' } })
    )

    expect(outcome).toEqual({ redirect: pageAddressOf('notification-hub') })
  })

  it('lists the overview sections up to the addresses, with no contact address section', () => {
    const words = pageWordsOf('notification-hub')

    const model = modelOf(
      hooks['notification-hub'],
      viewContextForPage('notification-hub')
    )

    expect(model.sections.map(({ title }) => title)).toEqual([
      words.sections.about.title,
      words.sections.goods.title,
      words.sections.transport.title,
      words.sections.documents.title,
      words.sections.addresses.title
    ])
  })

  it('reviews the notification in sections that end at the addresses', () => {
    const model = modelOf(
      hooks['review-notification'],
      viewContextForPage('review-notification')
    )

    expect(model.sections.map(({ id }) => id)).toEqual([
      'about',
      'goods',
      'transport',
      'documents',
      'addresses'
    ])
  })

  it("heads the review of the visitor's notification with its reference, the draft status, Copy as new and Delete, and the page's date created and customs document code", () => {
    const words = pageWordsOf('review-notification').recordHeader
    const data = { ...completeSession(), notificationReference: 'GBN-AB-1' }

    const model = modelOf(
      hooks['review-notification'],
      viewContextForPage('review-notification', { data })
    )

    expect(model.recordHeader).toEqual({
      reference: 'GBN-AB-1',
      offersCopy: false,
      form: 'as-built',
      status: {
        text: words.statuses.draft,
        kind: 'notification',
        reference: ''
      },
      actionButtons: [
        { text: words.actions.copyAsNew, href: '#' },
        { text: words.actions.delete, href: '#', isWarning: true }
      ],
      dateLabel: words.dateCreated,
      dateValue: words.dateCreatedValue,
      importReferenceRows: [
        {
          key: words.importReference.customsDocumentCode,
          value: words.importReference.customsDocumentCodeValue
        }
      ]
    })
  })

  it("heads the review with the session's own status when it has one", () => {
    const data = {
      ...completeSession(),
      notificationReference: 'GBN-AB-1',
      notificationStatus: 'Status in the session'
    }

    const model = modelOf(
      hooks['review-notification'],
      viewContextForPage('review-notification', { data })
    )

    expect(model.recordHeader.status).toMatchObject({
      text: 'Status in the session'
    })
  })

  it('holds a hook for every page of the journey that has one: the first notification pages and the postcode lookup', () => {
    expect(hookedPageIdsOf(hooks)).toEqual([
      ...FIRST_NOTIFICATION_PAGE_IDS,
      'postcode-lookup'
    ])
  })

  it("opens the journey's own address details page with the section from the address picker's Add a new address", () => {
    const model = modelOf(
      hooks['consignment-address-select'],
      viewContextForPage('consignment-address-select', {
        query: { section: 'place-of-origin' }
      })
    )

    expect(model.addAddressHref).toBe(
      `${pageAddressOf('address-book-lookup')}?from=place-of-origin`
    )
  })

  it("shows the address details page's section note when it is opened from a section", () => {
    const model = modelOf(
      hooks['address-book-lookup'],
      viewContextForPage('address-book-lookup', {
        query: { from: 'place-of-origin' }
      })
    )

    expect(model.buildDifferences).toEqual(
      pageWordsOf('address-book-lookup').buildDifferencesOpenedFrom.section
    )
  })

  it.each([
    [
      'opened from the address book',
      {
        data: {
          addressBookAddressCategory: 'origin-and-consignor',
          addressBookAddressType: 'place-of-origin'
        }
      }
    ],
    ['changing an entry', { query: { addressId: 'tech-imports-ltd' } }]
  ])(
    "shows the address details page's address book note when %s",
    (_, options) => {
      const model = modelOf(
        hooks['address-book-lookup'],
        viewContextForPage('address-book-lookup', options)
      )

      expect(model.buildDifferences).toEqual(
        pageWordsOf('address-book-lookup').buildDifferencesOpenedFrom
          .addressBook
      )
    }
  )

  describe('a submitted notification', () => {
    useFixedClock()

    it("is opened from the dashboard's View in the journey's own review", () => {
      quietInfoLog()

      const model = modelOf(
        hooks.dashboard,
        viewContextForPage('dashboard', {
          data: sessionWithSubmittedNotifications(1)
        })
      )

      const [submitted] = model.notifications
      expect(submitted.viewHref).toBe(
        `${pageAddressOf('review-notification')}?submitted=${encodeURIComponent(submitted.id)}`
      )
    })

    it('is reviewed read only under its reference, with no actions', () => {
      quietInfoLog()
      const data = sessionWithSubmittedNotifications(1)
      const [submitted] = data.submittedNotifications
      const ctx = viewContextForPage('review-notification', {
        data,
        query: { submitted: submitted.id }
      })

      const model = modelOf(hooks['review-notification'], ctx, {
        loadsFirst: true
      })

      expect(model.readOnly).toBe(true)
      expect(model.recordHeader.reference).toBe(submitted.reference)
      expect(model.recordHeader.actionButtons).toEqual([])
    })
  })
})
