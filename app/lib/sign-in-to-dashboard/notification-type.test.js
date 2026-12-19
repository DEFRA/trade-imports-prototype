import { afterEach, describe, expect, it, vi } from 'vitest'
import {
  expectOneLog,
  journeyContext,
  recordedResponse,
  recordedRoutes
} from '../../../test-support/converted-journey-context'
import { loadJourney } from '../journey-engine/loader'

const { notificationTypePage } = require('./notification-type')

const JOURNEY_ID = 'sign-in-to-dashboard'
const { contextForPage, pageAddressOf, pageWordsOf } =
  journeyContext(JOURNEY_ID)

const words = pageWordsOf('notification-type')

afterEach(() => {
  vi.restoreAllMocks()
})

const createNotification = ({ query = {}, data = {} } = {}) => {
  const { router, handlerOf } = recordedRoutes()
  notificationTypePage.routes(router, loadJourney(JOURNEY_ID))
  const res = recordedResponse()
  const req = { query, session: { data } }
  handlerOf('GET', `/${JOURNEY_ID}/create-notification`)(req, res)
  return { data, res }
}

describe('creating a notification', () => {
  it('starts a draft of a known category, marks it as started from a dashboard, opens origin and logs once', () => {
    const info = vi.spyOn(console, 'info').mockImplementation(() => {})

    const { data, res } = createNotification({
      query: { category: 'germinal-products' }
    })

    expect(data).toMatchObject({
      notificationType: 'germinal-products',
      notificationStatus: 'Draft',
      startedFromCategoryDashboard: true
    })
    expect(res.cookies).toEqual([])
    expect(res.redirects).toEqual([pageAddressOf('origin-of-the-import')])
    expect(info).toHaveBeenCalledTimes(1)
    expect(info).toHaveBeenCalledWith('Notification started', {
      journeyId: JOURNEY_ID,
      route: 'create-notification',
      type: 'germinal-products',
      reference: data.notificationReference
    })
  })

  it('starts a draft with no type when no category is given, opens the notification type page and logs once', () => {
    const info = vi.spyOn(console, 'info').mockImplementation(() => {})

    const { data, res } = createNotification()

    expect(data.notificationType).toBeNull()
    expect(data.startedFromCategoryDashboard).toBe(false)
    expect(res.redirects).toEqual([pageAddressOf('notification-type')])
    expect(info).toHaveBeenCalledTimes(1)
    expect(info).toHaveBeenCalledWith('Notification started', {
      journeyId: JOURNEY_ID,
      route: 'create-notification',
      reference: data.notificationReference
    })
  })

  it('does the same for a category that is not an import type, and warns once with the category', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})

    const { data, res } = createNotification({
      query: { category: 'potatoes' }
    })

    expect(data.notificationType).toBeNull()
    expect(res.redirects).toEqual([pageAddressOf('notification-type')])
    expect(warn).toHaveBeenCalledTimes(1)
    expect(warn).toHaveBeenCalledWith(
      'Unknown category, notification started with no type',
      {
        journeyId: JOURNEY_ID,
        route: 'create-notification',
        category: 'potatoes',
        reference: data.notificationReference
      }
    )
  })

  it('removes the answers of an earlier notification and keeps the signed-in account', () => {
    vi.spyOn(console, 'info').mockImplementation(() => {})
    const account = { email: 'jo@example.com' }

    const { data } = createNotification({
      data: {
        account,
        countryOfOrigin: 'France',
        transporterId: 'a-transporter'
      }
    })

    expect(data.account).toBe(account)
    expect(data.countryOfOrigin).toBeUndefined()
    expect(data.transporterId).toBeUndefined()
  })

  it('gives each new notification its own draft reference', () => {
    vi.spyOn(console, 'info').mockImplementation(() => {})

    const { data } = createNotification({
      data: { notificationReference: 'GBN-AG-26-ABC123' }
    })

    expect(data.notificationReference).toMatch(/^GBN-AG-26-[A-Z0-9]{6}$/)
    expect(data.notificationReference).not.toBe('GBN-AG-26-ABC123')
  })
})

describe('the notification type page', () => {
  it('lists the options of its page file and checks the chosen type', () => {
    const model = {}

    notificationTypePage.get(
      contextForPage('notification-type', {
        data: { notificationType: 'potatoes' }
      }),
      model
    )

    expect(model.notificationTypeItems).toEqual(
      words.options.map(({ value, text }) => ({
        value,
        text,
        checked: value === 'potatoes'
      }))
    )
  })

  it('refuses no answer with the page file error', () => {
    const result = notificationTypePage.validate(
      contextForPage('notification-type')
    )

    expect(result.errors.notificationType.text).toBe(
      words.errors.notificationType
    )
  })

  it('refuses a value the page file does not list and warns once', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
    const ctx = contextForPage('notification-type', {
      body: { notificationType: 'marine-fish' }
    })

    const result = notificationTypePage.validate(ctx)

    expect(result.ok).toBe(false)
    expectOneLog(
      warn,
      'Unlisted answer ignored',
      { field: 'notificationType' },
      ctx
    )
  })

  it('accepts a type that has no dashboard', () => {
    const result = notificationTypePage.validate(
      contextForPage('notification-type', {
        body: { notificationType: 'wood-products' }
      })
    )

    expect(result).toEqual({
      ok: true,
      value: { notificationType: 'wood-products' }
    })
  })

  it('stores the chosen type and clears the chosen species and logs once when the type changes', () => {
    const info = vi.spyOn(console, 'info').mockImplementation(() => {})
    const data = {
      notificationType: 'live-animals',
      notificationReference: 'GBN-AG-26-ABC123',
      selectedSpecies: ['cattle-bos-taurus']
    }
    const ctx = contextForPage('notification-type', { data })

    notificationTypePage.process(ctx, { notificationType: 'germinal-products' })

    expect(data.notificationType).toBe('germinal-products')
    expect(data.selectedSpecies).toEqual([])
    expectOneLog(
      info,
      'Notification type changed, chosen commodities cleared',
      {
        previousType: 'live-animals',
        notificationType: 'germinal-products',
        reference: 'GBN-AG-26-ABC123'
      },
      ctx
    )
  })

  it('keeps the chosen species and logs nothing when the type is the same', () => {
    const info = vi.spyOn(console, 'info').mockImplementation(() => {})
    const data = {
      notificationType: 'live-animals',
      selectedSpecies: ['cattle-bos-taurus']
    }

    notificationTypePage.process(
      contextForPage('notification-type', { data }),
      {
        notificationType: 'live-animals'
      }
    )

    expect(data.selectedSpecies).toEqual(['cattle-bos-taurus'])
    expect(info).not.toHaveBeenCalled()
  })
})
