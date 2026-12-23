import { afterEach, describe, expect, it, vi } from 'vitest'
import {
  expectOneLog,
  itLeavesTheAddressDesignsOff,
  journeyContext,
  recordedResponse,
  requestWithCookie,
  quietInfoLog
} from '../../../test-support/converted-journey-context'
import { listedNotifications } from '../converted-heroku/dashboard-notifications'

const hooks = require('./hooks')
const { loadJourney } = require('../journey-engine/loader')
const { readHerokuOnlyData } = require('../converted-heroku/heroku-only-data')

const { contextForPage, pageAddressOf, pageWordsOf } = journeyContext(
  'sign-in-to-dashboard'
)

afterEach(() => {
  vi.restoreAllMocks()
})

describe('deleting a notification in the sign-in journey', () => {
  const notificationTypeNames = () =>
    loadJourney('sign-in-to-dashboard').text.notificationTypeNames
  const liveAnimalsName = notificationTypeNames()['live-animals']
  const [example] = listedNotifications(
    {},
    pageWordsOf('live-animals'),
    'live-animals'
  )

  const deleted = () => {
    const data = {}
    const ctx = {
      ...contextForPage('delete-notification', {
        query: { reference: example.reference },
        data
      }),
      res: { locals: {} }
    }
    const page = hooks['delete-notification']
    return { ctx, outcome: page.process(ctx, page.validate(ctx).value) }
  }

  afterEach(() => {
    notificationTypeNames()['live-animals'] = liveAnimalsName
  })

  it('returns to the dashboard of the notification type', () => {
    quietInfoLog()

    expect(deleted().outcome).toEqual({
      redirect: pageAddressOf('live-animals')
    })
  })

  it('returns to the home and warns once with the notification when no type dashboard has its type name', () => {
    quietInfoLog()
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
    delete notificationTypeNames()['live-animals']

    const { ctx, outcome } = deleted()

    expect(outcome).toEqual({ redirect: pageAddressOf('dashboard-home') })
    expectOneLog(
      warn,
      'No type dashboard for the deleted notification, returning to the home',
      { reference: example.reference, categoryLabel: liveAnimalsName },
      ctx
    )
  })
})

const withImportType = (ctx, importType) => {
  const res = recordedResponse()
  res.locals.importType = importType
  return { ...ctx, req: requestWithCookie(), res }
}

describe('the transporter add pages of the sign-in journey', () => {
  it.each(['transporter-add-private', 'transporter-add-commercial'])(
    'send %s cancel to the dashboard of the chosen import type',
    (pageId) => {
      quietInfoLog()
      const ctx = withImportType(
        contextForPage(pageId, { body: { action: 'cancel' } }),
        'germinal-products'
      )

      const result = hooks[pageId].process(ctx, { cancelled: true })

      expect(result).toEqual({ redirect: pageAddressOf('germinal-products') })
    }
  )
})

describe('the commodity search of the sign-in journey', () => {
  it('offers the live rows Heroku adds to the live search', () => {
    const [addedRow] = readHerokuOnlyData('added-live-commodity-rows')
    const model = {}

    hooks['what-are-you-importing'].get(
      contextForPage('what-are-you-importing', { data: {} }),
      model
    )

    expect(
      JSON.parse(model.commoditiesSearchJson).map(({ id }) => id)
    ).toContain(addedRow.id)
  })
})

describe('the commodity search hint of the sign-in journey', () => {
  it.each([
    ['germinalHint', 'germinal-products'],
    ['hint', 'live-animals']
  ])('is the page file %s for a %s notification', (hintKey, type) => {
    const model = {}
    const ctx = contextForPage('what-are-you-importing', {
      data: { notificationType: type }
    })

    hooks['what-are-you-importing'].get(ctx, model)

    expect(model.searchHint).toBe(ctx.page.content.text.search[hintKey])
  })
})

describe('the draft reference of the sign-in journey', () => {
  it('is given on a notification page', () => {
    const ctx = withImportType(
      contextForPage('origin-of-the-import'),
      'live-animals'
    )

    hooks.context(ctx)

    expect(ctx.data.notificationReference).toMatch(/^GBN-AG-26-/)
  })

  it('is not given on a dashboard page', () => {
    const ctx = withImportType(contextForPage('live-animals'), 'live-animals')

    hooks.context(ctx)

    expect(ctx.data.notificationReference).toBeUndefined()
  })

  it.each(['notification-hub', 'review-notification'])(
    'is given on %s',
    (pageId) => {
      const ctx = withImportType(contextForPage(pageId), 'live-animals')

      hooks.context(ctx)

      expect(ctx.data.notificationReference).toMatch(/^GBN-AG-26-/)
    }
  )

  it.each(['find-address', 'find-address-select'])(
    'is given on %s when it finds an address for a section',
    (pageId) => {
      const ctx = withImportType(
        contextForPage(pageId, { query: { section: 'consignee' } }),
        'live-animals'
      )

      hooks.context(ctx)

      expect(ctx.data.notificationReference).toMatch(/^GBN-AG-26-/)
    }
  )

  it.each(['find-address', 'address-book-add'])(
    'is not given on %s for the address book',
    (pageId) => {
      const ctx = withImportType(contextForPage(pageId), 'live-animals')

      hooks.context(ctx)

      expect(ctx.data.notificationReference).toBeUndefined()
    }
  )
})

describe('the notification overview of the sign-in journey', () => {
  const overviewModelOf = (cookie) => {
    const ctx = {
      ...contextForPage('notification-hub'),
      req: requestWithCookie(cookie),
      res: recordedResponse()
    }
    hooks.context(ctx)
    const model = {}
    hooks['notification-hub'].get(ctx, model)
    return model
  }

  it('lists the sections its page words name, leaving out the contact section', () => {
    const sectionWords = pageWordsOf('notification-hub').sections

    expect(
      overviewModelOf('entry-type=live-animals').sections.map(
        ({ title }) => title
      )
    ).toEqual(Object.values(sectionWords).map(({ title }) => title))
  })

  it('returns to the germinal products dashboard when that import type is chosen', () => {
    expect(
      overviewModelOf('entry-type=germinal-products').secondaryAction.href
    ).toBe(pageAddressOf('germinal-products'))
  })
})

describe('the import type of the sign-in journey on the templates and address book', () => {
  it.each(['templates', 'address-book'])(
    'captions %s with the import type the cookie chose and links to the choose page to change it',
    (pageId) => {
      const ctx = {
        ...contextForPage(pageId),
        req: requestWithCookie('entry-type=germinal-products'),
        res: recordedResponse()
      }
      const words = pageWordsOf(pageId)
      const model = {}

      hooks.context(ctx)
      hooks[pageId].get(ctx, model)

      expect(model.typeCaption).toBe(
        words.notificationTypeNames['germinal-products']
      )
      expect(model.changeImportType).toEqual({
        href: pageAddressOf('choose'),
        text: words.dashboard.changeImportType
      })
    }
  )
})

describe('the address designs in the sign-in journey', () => {
  itLeavesTheAddressDesignsOff('sign-in-to-dashboard', hooks)
})
