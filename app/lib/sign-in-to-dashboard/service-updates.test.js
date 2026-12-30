import { afterEach, describe, expect, it, vi } from 'vitest'
import {
  expectOneLog,
  journeyContext,
  recordedResponse,
  recordedRoutes,
  quietInfoLog
} from '../../../test-support/converted-journey-context'

const {
  serviceUpdatesPage,
  startPage,
  applyServiceUpdates
} = require('./service-updates')

const { contextForPage, pageWordsOf } = journeyContext('sign-in-to-dashboard')

const updates = pageWordsOf('service-updates').updates
const [firstUpdate] = updates
const READ_COOKIE = 'entry-hidden-service-updates'
const SWITCH_COOKIE = 'entry-service-updates'
const ctx = contextForPage('service-updates')

const handlerOf = (method, path) => {
  const recorded = recordedRoutes()
  serviceUpdatesPage.routes(recorded.router)
  return recorded.handlerOf(method, path)
}

const requestWith = (cookie, body = {}) => ({
  headers: { cookie },
  body,
  query: {}
})

afterEach(() => {
  vi.restoreAllMocks()
})

describe('marking a service update read', () => {
  const markRead = (id, cookie = '') => {
    const res = recordedResponse()
    handlerOf('POST', '/sign-in-to-dashboard/mark-service-update-read')(
      requestWith(cookie, { id }),
      res
    )
    return res
  }

  it('saves a known update as read, goes back to the page and logs once with the update', () => {
    const info = quietInfoLog()

    const res = markRead(firstUpdate.id)

    expect(res.cookies).toEqual([
      expect.objectContaining({ name: READ_COOKIE, value: firstUpdate.id })
    ])
    expect(res.redirects).toEqual(['/sign-in-to-dashboard/service-updates'])
    expectOneLog(
      info,
      'Service update marked read',
      { updateId: firstUpdate.id },
      ctx
    )
  })

  it('saves nothing for an unknown update and warns once with it', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})

    const res = markRead('no-such-update')

    expect(res.cookies).toEqual([])
    expectOneLog(
      warn,
      'Unknown service update, nothing marked read',
      { updateId: 'no-such-update' },
      ctx
    )
  })

  it('saves nothing for an update that is already read and warns once with it', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})

    const res = markRead(firstUpdate.id, `${READ_COOKIE}=${firstUpdate.id}`)

    expect(res.cookies).toEqual([])
    expectOneLog(
      warn,
      'Service update already read, nothing changed',
      { updateId: firstUpdate.id },
      ctx
    )
  })
})

describe('marking a service update unread', () => {
  const markUnread = (id, cookie = '') => {
    const res = recordedResponse()
    handlerOf('POST', '/sign-in-to-dashboard/mark-service-update-unread')(
      requestWith(cookie, { id }),
      res
    )
    return res
  }

  it('removes the update from the read ones, goes to the read list and logs once with the update', () => {
    const info = quietInfoLog()

    const res = markUnread(firstUpdate.id, `${READ_COOKIE}=${firstUpdate.id}`)

    expect(res.cookies).toEqual([
      expect.objectContaining({ name: READ_COOKIE, value: '' })
    ])
    expect(res.redirects).toEqual([
      '/sign-in-to-dashboard/service-updates#read'
    ])
    expectOneLog(
      info,
      'Service update marked unread',
      { updateId: firstUpdate.id },
      ctx
    )
  })

  it('changes nothing for an update that is not read and warns once with it', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})

    const res = markUnread(firstUpdate.id)

    expect(res.cookies).toEqual([])
    expectOneLog(
      warn,
      'Service update not read, nothing marked unread',
      { updateId: firstUpdate.id },
      ctx
    )
  })
})

describe('the service updates demo', () => {
  it('switches the banner on with the updates that start read already read and logs once', () => {
    const info = quietInfoLog()
    const res = recordedResponse()

    handlerOf('GET', '/sign-in-to-dashboard/service-updates-demo')(
      requestWith(''),
      res
    )

    const startsRead = updates
      .filter((update) => update.startsRead)
      .map((update) => update.id)
      .join(',')
    expect(res.cookies).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ name: SWITCH_COOKIE, value: 'on' }),
        expect.objectContaining({ name: READ_COOKIE, value: startsRead })
      ])
    )
    expect(res.redirects).toEqual(['/sign-in-to-dashboard/live-animals'])
    expectOneLog(info, 'Service updates switched on', {}, ctx)
  })

  it('is switched off by the start page, logging once only when it was on', () => {
    const info = quietInfoLog()
    const startCtx = contextForPage('start')

    const off = recordedResponse()
    off.clearCookie = vi.fn((name) => off.clearedCookies.push({ name }))
    startPage.get({
      ...startCtx,
      req: requestWith(`${SWITCH_COOKIE}=on`),
      res: off
    })
    expect(off.clearedCookies).toEqual([{ name: SWITCH_COOKIE }])
    expectOneLog(info, 'Service updates switched off', {}, startCtx)

    info.mockClear()
    const already = recordedResponse()
    startPage.get({ ...startCtx, req: requestWith(''), res: already })
    expect(already.clearedCookies).toEqual([])
    expect(info).not.toHaveBeenCalled()
  })
})

describe('the service updates a request carries', () => {
  it('are none while the banner is off', () => {
    const res = recordedResponse()

    applyServiceUpdates(requestWith(''), res)

    expect(res.locals.serviceUpdatesOn).toBeUndefined()
  })

  it('split the updates into unread and read by the read cookie', () => {
    const res = recordedResponse()

    applyServiceUpdates(
      requestWith(`${SWITCH_COOKIE}=on; ${READ_COOKIE}=${firstUpdate.id}`),
      res
    )

    expect(res.locals.readServiceUpdates.map(({ id }) => id)).toEqual([
      firstUpdate.id
    ])
    expect(res.locals.unreadServiceUpdates).toHaveLength(updates.length - 1)
  })
})

describe('the service updates page', () => {
  it('pages the unread updates ten to a page', () => {
    vi.spyOn(console, 'warn').mockImplementation(() => {})
    const unreadServiceUpdates = Array.from(
      { length: 13 },
      (unused, index) => ({
        id: `update-${index + 1}`
      })
    )
    const model = {}

    serviceUpdatesPage.get(
      {
        ...ctx,
        req: { query: { unreadPage: '2' } },
        res: { locals: { unreadServiceUpdates } }
      },
      model
    )

    expect(model.unreadPage.updates).toHaveLength(3)
    expect(model.unreadPage.total).toBe(13)
    expect(model.unreadPage.from).toBe(11)
    expect(model.unreadPage.to).toBe(13)
  })
})

describe('the service updates page in preview', () => {
  it('shows the demo updates, unread and read, while service updates are off', () => {
    const model = {}

    serviceUpdatesPage.get(
      { ...ctx, preview: true, req: { query: {} }, res: { locals: {} } },
      model
    )

    expect(model.unreadServiceUpdates).toEqual(
      updates.filter((update) => !update.startsRead)
    )
    expect(model.readServiceUpdates).toEqual(
      updates.filter((update) => update.startsRead)
    )
    expect(model.unreadPage.total).toBeGreaterThan(0)
  })

  it('shows the visitor own updates while service updates are on', () => {
    const model = {}

    serviceUpdatesPage.get(
      {
        ...ctx,
        preview: true,
        req: { query: {} },
        res: {
          locals: {
            serviceUpdatesOn: true,
            unreadServiceUpdates: [firstUpdate],
            readServiceUpdates: []
          }
        }
      },
      model
    )

    expect(model.unreadServiceUpdates).toEqual([firstUpdate])
    expect(model.readServiceUpdates).toEqual([])
  })
})
