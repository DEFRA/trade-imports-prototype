import { afterEach, describe, expect, it, vi } from 'vitest'
import {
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
const { GBN_REFERENCE_FORMAT } = require('./draft-reference')

const JOURNEY_ID = 'first-notification-as-built'

const hooksWith = (options) =>
  firstNotificationPageHooksOf({
    asksForContactAddress: true,
    addButtonBesideHeading: false,
    addAddressThrough: 'page-link',
    reviewLayout: 'by-part',
    recordHeaderForm: 'none',
    linksBelowAddress: false,
    ...options
  })
const hooks = hooksWith({})
const { contextWith, contextForPage, viewContextForPage, pageAddressOf } =
  journeyContext(JOURNEY_ID)

afterEach(() => {
  vi.restoreAllMocks()
})

describe('#firstNotificationPageHooksOf', () => {
  it('holds the hooks of the pages from the origin of the import to the submitted page, with the transporter add pages, the address picker, the CPH number and permanent address pages, the overview and the dashboard', () => {
    const pageIds = Object.keys(hooks).filter(
      (key) => !['context', 'routes'].includes(key)
    )

    expect(pageIds).toEqual([
      'origin-of-the-import',
      'what-are-you-importing',
      'reason-for-import',
      'consignment-details',
      'animal-identification-details',
      'additional-animal-details',
      'arrival-details',
      'transit-countries',
      'transporter',
      'transporter-add',
      'transporter-add-private',
      'transporter-add-commercial',
      'upload-documents',
      'roles-and-addresses',
      'consignment-address-select',
      'cph-number',
      'permanent-address-animals',
      'review-notification',
      'declaration',
      'notification-submitted',
      'notification-hub',
      'dashboard'
    ])
  })

  it('writes a GBN draft reference on a page of a notification with none', () => {
    const ctx = contextWith({ data: {} })

    hooks.context(ctx)

    expect(ctx.data.notificationReference).toMatch(
      new RegExp(`^${GBN_REFERENCE_FORMAT.source}$`)
    )
  })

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
})
