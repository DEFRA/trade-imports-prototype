import { describe, expect, it } from 'vitest'
import { journeyContext } from '../../../test-support/converted-journey-context'

const { notificationPagesOf } = require('./notification-pages')

const fixedOptions = {
  dashboardAddressOf: () => '/somewhere/dashboard',
  recordOf: () => undefined
}

describe('the notification pages', () => {
  const { contextForPage } = journeyContext('cross-journey-dashboard')

  it('the sign-in and cross-journey dashboards both serve every notification page', () => {
    const signInPageIds = Object.keys(notificationPagesOf(fixedOptions).pages)

    expect(Object.keys(require('../sign-in-to-dashboard/hooks'))).toEqual(
      expect.arrayContaining(signInPageIds)
    )
    expect(Object.keys(require('../cross-journey-dashboard/hooks'))).toEqual(
      expect.arrayContaining(signInPageIds)
    )
  })

  it('takes the dashboard address the submitted page links to from its option', () => {
    const { pages } = notificationPagesOf(fixedOptions)
    const model = {}

    pages['notification-submitted'].get(
      contextForPage('notification-submitted'),
      model
    )

    expect(model.dashboardAddress).toBe('/somewhere/dashboard')
  })

  it('counts a find address page as a notification page only for an address section', () => {
    const { isNotificationPage } = notificationPagesOf(fixedOptions)

    expect(
      isNotificationPage(
        contextForPage('find-address', { query: { section: 'consignor' } })
      )
    ).toBe(true)
    expect(isNotificationPage(contextForPage('find-address'))).toBe(false)
    expect(isNotificationPage(contextForPage('origin-of-the-import'))).toBe(
      true
    )
    expect(isNotificationPage(contextForPage('templates'))).toBe(false)
  })
})
