import { afterEach, describe, expect, it, vi } from 'vitest'
import {
  expectOneLog,
  journeyContext,
  recordedResponse,
  recordedRoutes,
  requestWithCookie
} from '../../../test-support/converted-journey-context'

const {
  CHOOSE_PAGE_IDS,
  applyChosenImportType,
  choosePage,
  placeholderDashboardPage,
  dashboardPathOf,
  typeDashboardPageIdOf
} = require('./import-type')

const { contextForPage, pageWordsOf } = journeyContext('sign-in-to-dashboard')

const types = pageWordsOf('choose').types
const { notificationTypeNames } = pageWordsOf('choose')

const routeOf = (method, path) => {
  const { router, handlerOf } = recordedRoutes()
  choosePage.routes(router)
  return handlerOf(method, path)
}

afterEach(() => {
  vi.restoreAllMocks()
})

describe('the import type pages', () => {
  it.each(CHOOSE_PAGE_IDS)(
    '%s lists the import types in order with the words and codes of the choose page',
    (pageId) => {
      const ctx = {
        ...contextForPage(pageId),
        req: requestWithCookie()
      }
      const model = {}

      require('./hooks')[pageId].get(ctx, model)

      expect(model.typeItems.map(({ code }) => code)).toEqual(
        Object.values(types).map(({ code }) => code)
      )
      expect(model.typeItems.map(({ href }) => href)).toEqual(
        Object.keys(types).map((type) => `/sign-in-to-dashboard/go/${type}`)
      )
    }
  )

  it('shows the next sign-in notice until its cookie says it is hidden', () => {
    const model = {}
    const ctx = { ...contextForPage('choose'), req: requestWithCookie() }
    choosePage.get(ctx, model)
    expect(model.showNextSignInNotice).toBe(true)

    const hidden = {}
    choosePage.get(
      {
        ...ctx,
        req: requestWithCookie('entry-hide-next-sign-in-notice=yes')
      },
      hidden
    )
    expect(hidden.showNextSignInNotice).toBe(false)
  })
})

describe('choosing an import type', () => {
  it('sets the type cookie, goes to that type dashboard and logs once with the type', () => {
    const info = vi.spyOn(console, 'info').mockImplementation(() => {})
    const res = recordedResponse()

    routeOf('GET', '/sign-in-to-dashboard/go/:type')(
      { params: { type: 'germinal-products' } },
      res
    )

    expect(res.cookies).toEqual([
      expect.objectContaining({
        name: 'entry-type',
        value: 'germinal-products',
        options: expect.objectContaining({ path: '/sign-in-to-dashboard' })
      })
    ])
    expect(res.redirects).toEqual(['/sign-in-to-dashboard/germinal-products'])
    expectOneLog(
      info,
      'Import type chosen',
      { type: 'germinal-products' },
      contextForPage('choose')
    )
  })

  it('goes back to choose and warns once with the type when it is unknown', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
    const res = recordedResponse()

    routeOf('GET', '/sign-in-to-dashboard/go/:type')(
      { params: { type: 'no-such-type' } },
      res
    )

    expect(res.cookies).toEqual([])
    expect(res.redirects).toEqual(['/sign-in-to-dashboard/choose'])
    expectOneLog(
      warn,
      'Unknown import type, back to choose',
      { type: 'no-such-type' },
      contextForPage('choose')
    )
  })
})

describe('hiding the next sign-in notice', () => {
  it('sets its cookie, returns to the page it came from and logs once with that page', () => {
    const info = vi.spyOn(console, 'info').mockImplementation(() => {})
    const res = recordedResponse()

    routeOf('GET', '/sign-in-to-dashboard/hide-next-sign-in-notice')(
      { query: { from: 'choose-3' } },
      res
    )

    expect(res.cookies).toEqual([
      expect.objectContaining({
        name: 'entry-hide-next-sign-in-notice',
        value: 'yes'
      })
    ])
    expect(res.redirects).toEqual(['/sign-in-to-dashboard/choose-3'])
    expectOneLog(
      info,
      'Next sign-in notice hidden',
      { returnedTo: 'choose-3' },
      contextForPage('choose')
    )
  })

  it('returns to choose and warns once with the page when the page it came from is unknown', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
    const res = recordedResponse()

    routeOf('GET', '/sign-in-to-dashboard/hide-next-sign-in-notice')(
      { query: { from: 'somewhere-else' } },
      res
    )

    expect(res.redirects).toEqual(['/sign-in-to-dashboard/choose'])
    expectOneLog(
      warn,
      'Unknown page on hiding the next sign-in notice',
      { page: 'somewhere-else' },
      contextForPage('choose')
    )
  })
})

describe('the chosen import type', () => {
  it('is set on the response from a known type cookie', () => {
    const res = recordedResponse()

    applyChosenImportType(
      requestWithCookie('entry-type=germinal-products'),
      res
    )

    expect(res.locals.importType).toBe('germinal-products')
    expect(res.locals.importTypeName).toBe(
      notificationTypeNames['germinal-products']
    )
  })

  it('is left unset for an unknown type cookie', () => {
    const res = recordedResponse()

    applyChosenImportType(requestWithCookie('entry-type=no-such-type'), res)

    expect(res.locals.importType).toBeUndefined()
  })

  it('sends a dashboard link to live animals and warns once when no type is chosen', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})

    expect(dashboardPathOf(recordedResponse(), 'choose')).toBe(
      '/sign-in-to-dashboard/live-animals'
    )
    expectOneLog(
      warn,
      'No import type chosen, dashboard falls back',
      { fallbackType: 'live-animals' },
      contextForPage('choose')
    )
  })
})

describe('a placeholder dashboard', () => {
  it("takes its type name from the journey's notification type names", () => {
    const model = {}

    placeholderDashboardPage('marine-fish').get(
      contextForPage('marine-fish'),
      model
    )

    expect(model.placeholderTypeName).toBe(notificationTypeNames['marine-fish'])
  })

  it('offers the change import type link to the choose page', () => {
    const model = {}

    placeholderDashboardPage('marine-fish').get(
      contextForPage('marine-fish'),
      model
    )

    expect(model.changeImportType).toEqual({
      href: '/sign-in-to-dashboard/choose',
      text: pageWordsOf('marine-fish').dashboard.changeImportType
    })
  })
})

describe('the type dashboard of a notification type name', () => {
  it('is the import type with that name, in any case', () => {
    expect(typeDashboardPageIdOf('GERMINAL PRODUCTS')).toBe('germinal-products')
  })

  it('is none for a name no import type has', () => {
    expect(typeDashboardPageIdOf('Bees')).toBeUndefined()
  })
})
