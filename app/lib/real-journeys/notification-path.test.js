import { describe, it, expect } from 'vitest'
import {
  notificationPageOf,
  notificationPagePathOf,
  notificationPathOf
} from './notification-path'

const overlay = { setBase: '/high-risk-plants' }

describe('#notificationPathOf', () => {
  it('puts the journey id under the set base', () => {
    expect(notificationPathOf(overlay, 'n1')).toBe(
      '/high-risk-plants/notifications/n1'
    )
  })
})

describe('#notificationPagePathOf', () => {
  it('puts the page slug under the notification', () => {
    expect(notificationPagePathOf(overlay, 'n1', 'arrival-status')).toBe(
      '/high-risk-plants/notifications/n1/arrival-status'
    )
  })
})

describe('#notificationPageOf', () => {
  it('reads the journey id and the whole remainder as the page slug', () => {
    expect(
      notificationPageOf(
        overlay,
        '/high-risk-plants/notifications/n1/commodities/details'
      )
    ).toEqual({ journeyId: 'n1', slug: 'commodities/details' })
  })

  it('reads nothing from a path outside the notification pages', () => {
    expect(
      notificationPageOf(overlay, '/high-risk-plants/notifications/n1')
    ).toBe(null)
    expect(notificationPageOf(overlay, '/other/notifications/n1/page')).toBe(
      null
    )
  })

  it('treats a set base with regular expression characters as plain text', () => {
    const odd = { setBase: '/a.b' }

    expect(notificationPageOf(odd, '/aXb/notifications/n1/page')).toBe(null)
    expect(notificationPageOf(odd, '/a.b/notifications/n1/page')).toEqual({
      journeyId: 'n1',
      slug: 'page'
    })
  })
})
