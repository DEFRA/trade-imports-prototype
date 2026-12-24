import { describe, expect, it } from 'vitest'
import {
  journeyContext,
  submitPage
} from '../../../test-support/converted-journey-context'

const hooks = require('./hooks')

const { viewContextForPage, pageLinksOf } = journeyContext(
  'germinal-products-research-round-1'
)

describe('the journey hooks', () => {
  it('writes a CHEDP reference on a question page of a germinal products notification and keeps it on the next page', () => {
    const data = { notificationType: 'germinal-products' }

    hooks.context(viewContextForPage('origin-of-the-import', { data }))
    const writtenReference = data.notificationReference
    hooks.context(viewContextForPage('what-are-you-importing', { data }))

    expect(writtenReference).toMatch(/^GB\.2026\.\d{7} - CHEDP$/)
    expect(data.notificationReference).toBe(writtenReference)
  })

  it('writes a CHEDA reference on the notification type page before a type is chosen', () => {
    const data = {}

    hooks.context(viewContextForPage('notification-type', { data }))

    expect(data.notificationReference).toMatch(/^GB\.2026\.\d{7} - CHEDA$/)
  })

  it('saves and returns from what are you importing to the notification overview address the page declares', () => {
    const overviewAddress = pageLinksOf('what-are-you-importing').find(
      ({ text }) => text === 'Notification overview'
    ).goto

    const outcome = submitPage(
      hooks['what-are-you-importing'],
      viewContextForPage('what-are-you-importing', { body: { action: 'hub' } })
    )

    expect(outcome).toEqual({ redirect: overviewAddress })
  })
})
