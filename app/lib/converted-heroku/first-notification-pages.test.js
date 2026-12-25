import { afterEach, describe, expect, it, vi } from 'vitest'
import {
  journeyContext,
  quietInfoLog,
  recordedResponse,
  recordedRoutes
} from '../../../test-support/converted-journey-context'
import { loadJourney } from '../journey-engine/loader'

const {
  firstNotificationPageHooksOf,
  startAddressOf
} = require('./first-notification-pages')
const { GBN_REFERENCE_FORMAT } = require('./draft-reference')

const JOURNEY_ID = 'first-notification-as-built'
const A_DASHBOARD_ADDRESS = '/a-journey/its-dashboard'

const hooks = firstNotificationPageHooksOf({
  dashboardAddressOf: () => A_DASHBOARD_ADDRESS
})
const { contextWith, viewContextForPage } = journeyContext(JOURNEY_ID)

afterEach(() => {
  vi.restoreAllMocks()
})

describe('#firstNotificationPageHooksOf', () => {
  it('holds the hooks of the pages from the origin of the import to the transporter and its add pages', () => {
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
      'transporter-add-commercial'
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
    'returns to the dashboard address it is given when %s is cancelled',
    async (pageId) => {
      quietInfoLog()
      const ctx = viewContextForPage(pageId, { body: { action: 'cancel' } })

      const { value } = await hooks[pageId].validate(ctx)
      const outcome = hooks[pageId].process(ctx, value)

      expect(outcome).toEqual({ redirect: A_DASHBOARD_ADDRESS })
    }
  )
})
