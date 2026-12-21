import { afterEach, describe, expect, it, vi } from 'vitest'
import {
  journeyContext,
  recordedResponse,
  requestWithCookie
} from '../../../test-support/converted-journey-context'

const hooks = require('./hooks')
const { readHerokuOnlyData } = require('../converted-heroku/heroku-only-data')

const { contextForPage, pageAddressOf, pageWordsOf } = journeyContext(
  'sign-in-to-dashboard'
)

afterEach(() => {
  vi.restoreAllMocks()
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
      vi.spyOn(console, 'info').mockImplementation(() => {})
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
      overviewModelOf('entry-type=germinal-products').dashboardAddress
    ).toBe(pageAddressOf('germinal-products'))
  })
})
