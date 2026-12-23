import { afterEach, describe, expect, it, vi } from 'vitest'
import {
  expectOneLog,
  itLeavesTheAddressDesignsOff,
  journeyContext,
  withLinkAddresses,
  quietInfoLog
} from '../../../test-support/converted-journey-context'
import { listedNotifications } from '../converted-heroku/dashboard-notifications'

const hooks = require('./hooks')

const { contextForPage, pageWordsOf } = journeyContext(
  'cross-journey-dashboard'
)

const homeAddress = '/cross-journey-dashboard/home'
const [liveAnimalsExample] = listedNotifications(
  {},
  pageWordsOf('live-animals'),
  'live-animals'
)

const contextFor = (pageId, { query = {}, data = {} } = {}) => ({
  ...contextForPage(pageId, { query, data }),
  res: { locals: {} }
})

afterEach(() => {
  vi.restoreAllMocks()
})

describe('deleting a notification on the cross-journey dashboard', () => {
  it('stores the deletion, logs once, returns to the home, and the type dashboard then shows the deleted reference', () => {
    const info = quietInfoLog()
    const data = {}
    const ctx = contextFor('delete-notification', {
      query: { reference: liveAnimalsExample.reference },
      data
    })
    const page = hooks['delete-notification']

    const outcome = page.process(ctx, page.validate(ctx).value)
    const dashboard = {}
    hooks['live-animals'].get(contextFor('live-animals', { data }), dashboard)

    expect(data.deletedNotificationReferences).toEqual([
      liveAnimalsExample.reference
    ])
    expect(outcome).toEqual({ redirect: homeAddress })
    expect(dashboard.successMessage).toContain(liveAnimalsExample.reference)
    expectOneLog(
      info,
      'Notification deleted',
      { reference: liveAnimalsExample.reference },
      ctx
    )
  })

  it.each(['delete-notification', 'amend-notification'])(
    'returns an unknown reference on %s to the home and warns once',
    (pageId) => {
      const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
      const ctx = contextFor(pageId, { query: { reference: 'GBN-NONE' } })

      const outcome = hooks[pageId].load(ctx)

      expect(outcome).toEqual({ redirect: homeAddress })
      expectOneLog(
        warn,
        'Notification not found, redirected to the dashboard',
        { reference: 'GBN-NONE' },
        ctx
      )
    }
  )
})

describe('a type dashboard on the cross-journey dashboard', () => {
  it('counts the notifications of its type that need action and that changed status, linking each list', () => {
    const model = {}

    hooks['live-animals'].get(contextFor('live-animals'), model)

    expect(model.summary).toEqual({
      actionNeededCount: 1,
      statusUpdatedCount: 2,
      actionNeededHref:
        '/cross-journey-dashboard/actions?category=live-animals',
      statusUpdatedHref:
        '/cross-journey-dashboard/changes?category=live-animals'
    })
  })

  it('heads with its type name and goes back to the declared Back link', () => {
    const model = {}
    const ctx = withLinkAddresses(contextFor('germinal-products'), {
      Back: '/elsewhere/home'
    })

    hooks['germinal-products'].get(ctx, model)

    expect(model.dashboardPageHeading).toBe('Germinal products')
    expect(model.backLink).toBe('/elsewhere/home')
  })
})

describe('the amend and Use template links follow the addresses their pages declare', () => {
  it('opens the amend on the address the amend page declares', () => {
    const model = {}
    const ctx = withLinkAddresses(
      contextFor('amend-notification', {
        query: { reference: liveAnimalsExample.reference }
      }),
      { [pageWordsOf('amend-notification').confirm]: '/elsewhere/amend' }
    )

    hooks['amend-notification'].get(ctx, model)

    expect(model.amendAction).toBe(
      `/elsewhere/amend?reference=${liveAnimalsExample.reference}`
    )
  })

  it('opens Use template on the address the templates page declares', () => {
    const model = {}
    const ctx = withLinkAddresses(contextFor('templates'), {
      'Use template': '/elsewhere/:template/use'
    })

    hooks.templates.get(ctx, model)

    expect(model.templates[0].useHref).toBe(
      `/elsewhere/${model.templates[0].id}/use`
    )
  })
})

describe('the address designs on the cross-journey dashboard', () => {
  itLeavesTheAddressDesignsOff('cross-journey-dashboard', hooks)
})
