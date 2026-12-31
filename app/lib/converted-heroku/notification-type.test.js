import { afterEach, describe, expect, it, vi } from 'vitest'
import {
  CHED_LIVE_ANIMALS_REFERENCE,
  createNotificationThrough,
  expectOneLog,
  expectUnlistedAnswerWarning,
  journeyContext,
  liveAnimalsWithChedReferenceSession,
  quietInfoLog
} from '../../../test-support/converted-journey-context'

const { CHED_REFERENCE_FORMAT } = require('./draft-reference')
const {
  notificationTypePageOf,
  notificationTypeRadiosPageOf
} = require('./notification-type')

const notificationTypePage = notificationTypePageOf()

const JOURNEY_IDS = ['sign-in-to-dashboard', 'cross-journey-dashboard']
const JOURNEY_ID = 'germinal-products-research-round-1'
const { contextForPage, pageWordsOf } = journeyContext(JOURNEY_ID)

const words = pageWordsOf('notification-type')

afterEach(() => {
  vi.restoreAllMocks()
})

const createNotification = (journeyId, options) =>
  createNotificationThrough(notificationTypeRadiosPageOf(), journeyId, options)

describe.each(JOURNEY_IDS)('creating a notification in %s', (journeyId) => {
  const { pageAddressOf } = journeyContext(journeyId)

  it('starts a draft of a known notification type, marks it as started from a dashboard, opens origin and logs once', () => {
    const info = quietInfoLog()

    const { data, res } = createNotification(journeyId, {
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
      journeyId,
      route: 'create-notification',
      type: 'germinal-products',
      reference: data.notificationReference
    })
  })

  it('starts a draft with no type when no notification type is given, opens the notification type page and logs once', () => {
    const info = quietInfoLog()

    const { data, res } = createNotification(journeyId)

    expect(data.notificationType).toBeNull()
    expect(data.startedFromCategoryDashboard).toBe(false)
    expect(res.redirects).toEqual([pageAddressOf('notification-type')])
    expect(info).toHaveBeenCalledTimes(1)
    expect(info).toHaveBeenCalledWith('Notification started', {
      journeyId,
      route: 'create-notification',
      reference: data.notificationReference
    })
  })

  it('does the same for a requested notification type that is not one, and warns once with it', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})

    const { data, res } = createNotification(journeyId, {
      query: { category: 'potatoes' }
    })

    expect(data.notificationType).toBeNull()
    expect(res.redirects).toEqual([pageAddressOf('notification-type')])
    expect(warn).toHaveBeenCalledTimes(1)
    expect(warn).toHaveBeenCalledWith(
      'Unknown notification type, notification started with no type',
      {
        journeyId,
        route: 'create-notification',
        requestedNotificationType: 'potatoes',
        reference: data.notificationReference
      }
    )
  })

  it('removes the answers of an earlier notification and keeps the signed-in account', () => {
    quietInfoLog()
    const account = { email: 'jo@example.com' }

    const { data } = createNotification(journeyId, {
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
    quietInfoLog()

    const { data } = createNotification(journeyId, {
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

  it('stores the posted type and clears the species chosen for another type, logging once, when the session already holds the posted type', () => {
    const info = quietInfoLog()
    const data = {
      notificationType: 'germinal-products',
      notificationReference: 'GBN-AG-26-ABC123',
      selectedSpecies: ['cattle-bos-taurus'],
      speciesChosenForType: 'live-animals'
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

  it.each([
    ['the type is the same', { notificationType: 'live-animals' }],
    ['the first type chosen is the one they were chosen for', {}]
  ])(
    'keeps the chosen species and logs nothing when %s',
    (_, typeInSession) => {
      const info = quietInfoLog()
      const data = {
        ...typeInSession,
        selectedSpecies: ['cattle-bos-taurus'],
        speciesChosenForType: 'live-animals'
      }

      notificationTypePage.process(
        contextForPage('notification-type', { data }),
        { notificationType: 'live-animals' }
      )

      expect(data.selectedSpecies).toEqual(['cattle-bos-taurus'])
      expect(info).not.toHaveBeenCalled()
    }
  )
})

describe('starting a notification with references in the CHED format', () => {
  const journeyId = 'live-animals-research-round-2'
  const { contextForPage, pageAddressOf } = journeyContext(journeyId)
  const chedPage = notificationTypePageOf({
    referenceFormat: CHED_REFERENCE_FORMAT
  })

  it('gives a germinal products start a CHEDP reference', () => {
    quietInfoLog()

    const { data } = createNotificationThrough(chedPage, journeyId, {
      query: { category: 'germinal-products' }
    })

    expect(data.notificationReference).toMatch(/^GB\.2026\.\d{7} - CHEDP$/)
  })

  it('gives a start with no type a new CHEDA reference in place of the last one, and opens the notification type page', () => {
    quietInfoLog()
    vi.spyOn(Math, 'random').mockReturnValue(0)

    const { data, res } = createNotificationThrough(chedPage, journeyId, {
      data: liveAnimalsWithChedReferenceSession()
    })

    expect(data.notificationReference).toBe('GB.2026.7000000 - CHEDA')
    expect(res.redirects).toEqual([pageAddressOf('notification-type')])
  })

  it('draws a CHEDP reference, and logs once, when germinal products is chosen as the first type on the notification type page', () => {
    const info = quietInfoLog()
    const { data } = createNotificationThrough(chedPage, journeyId)
    const startReference = data.notificationReference
    info.mockClear()
    const ctx = contextForPage('notification-type', { data })

    chedPage.process(ctx, { notificationType: 'germinal-products' })

    expect(ctx.data.notificationReference).toMatch(/^GB\.2026\.\d{7} - CHEDP$/)
    expectOneLog(
      info,
      'Draft reference drawn again for the first chosen type',
      {
        notificationType: 'germinal-products',
        reference: ctx.data.notificationReference,
        previousReference: startReference
      },
      ctx
    )
  })

  it('draws a CHEDP reference when germinal products is chosen as the first type and is already in the session as posted', () => {
    quietInfoLog()
    const { data } = createNotificationThrough(chedPage, journeyId)
    data.notificationType = 'germinal-products'

    chedPage.process(contextForPage('notification-type', { data }), {
      notificationType: 'germinal-products'
    })

    expect(data.notificationReference).toMatch(/^GB\.2026\.\d{7} - CHEDP$/)
  })

  it('keeps the reference when the type is changed', () => {
    quietInfoLog()
    const data = liveAnimalsWithChedReferenceSession()

    chedPage.process(contextForPage('notification-type', { data }), {
      notificationType: 'germinal-products'
    })

    expect(data.notificationReference).toBe(CHED_LIVE_ANIMALS_REFERENCE)
  })
})

describe('the notification type radios page', () => {
  const journeyId = 'import-notification'
  const { contextForPage, contextForEnginePage, pageAddressOf } =
    journeyContext(journeyId)
  const radiosPage = notificationTypeRadiosPageOf()

  it('opens the radios page from a start with no type', () => {
    quietInfoLog()

    const { data, res } = createNotificationThrough(radiosPage, journeyId)

    expect(data.notificationType).toBeNull()
    expect(res.redirects).toEqual([pageAddressOf('notification-type')])
  })

  it('takes the type the engine stored, clears the species chosen for another type, logging once, and marks the notification as not started from a dashboard', () => {
    const info = quietInfoLog()
    const data = {
      notificationType: 'germinal-products',
      notificationReference: 'GBN-AG-26-ABC123',
      selectedSpecies: ['cattle-bos-taurus'],
      speciesChosenForType: 'live-animals',
      startedFromCategoryDashboard: true
    }
    const ctx = contextForPage('notification-type', { data })

    radiosPage.process(ctx, 'germinal-products')

    expect(data).toMatchObject({
      notificationType: 'germinal-products',
      notificationReference: 'GBN-AG-26-ABC123',
      selectedSpecies: [],
      startedFromCategoryDashboard: false
    })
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

  it('refuses no answer with the page error', () => {
    const page = contextForEnginePage('notification-type').page

    const result = radiosPage.validate(
      contextForEnginePage('notification-type')
    )

    expect(result).toEqual({ ok: false, error: page.content.errors.required })
  })

  it('refuses a value the page does not list with the page error, and warns once', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
    const ctx = contextForEnginePage('notification-type', {
      body: { notificationType: 'marine-fish' }
    })

    const result = radiosPage.validate(ctx)

    expect(result).toEqual({
      ok: false,
      error: ctx.page.content.errors.required
    })
    expectUnlistedAnswerWarning(warn, 'notificationType', ctx)
  })

  it('accepts each option the page lists', () => {
    const { options } = contextForEnginePage('notification-type').page.content

    const results = options.map(({ value }) =>
      radiosPage.validate(
        contextForEnginePage('notification-type', {
          body: { notificationType: value }
        })
      )
    )

    expect(results).toEqual(options.map(({ value }) => ({ ok: true, value })))
  })

  it('draws a CHEDP reference, and logs once, when germinal products is chosen as the first type, with references in the CHED format', () => {
    const chedRadiosPage = notificationTypeRadiosPageOf({
      referenceFormat: CHED_REFERENCE_FORMAT
    })
    const info = quietInfoLog()
    const { data } = createNotificationThrough(chedRadiosPage, journeyId)
    const startReference = data.notificationReference
    info.mockClear()
    data.notificationType = 'germinal-products'
    const ctx = contextForEnginePage('notification-type', { data })

    chedRadiosPage.process(ctx, 'germinal-products')

    expect(data.notificationReference).toMatch(/^GB\.2026\.\d{7} - CHEDP$/)
    expectOneLog(
      info,
      'Draft reference drawn again for the first chosen type',
      {
        notificationType: 'germinal-products',
        reference: data.notificationReference,
        previousReference: startReference
      },
      ctx
    )
  })
})
