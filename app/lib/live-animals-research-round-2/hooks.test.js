import { describe, expect, it } from 'vitest'
import {
  journeyContext,
  submitPage
} from '../../../test-support/converted-journey-context'

const hooks = require('./hooks')

const { viewContextForPage, pageLinksOf } = journeyContext(
  'live-animals-research-round-2'
)

describe('the journey hooks', () => {
  it('writes a CHEDA reference on a question page of a live animals notification and keeps it on the next page', () => {
    const data = { notificationType: 'live-animals' }

    hooks.context(viewContextForPage('origin-of-the-import', { data }))
    const writtenReference = data.notificationReference
    hooks.context(viewContextForPage('what-are-you-importing', { data }))

    expect(writtenReference).toMatch(/^GB\.2026\.\d{7} - CHEDA$/)
    expect(data.notificationReference).toBe(writtenReference)
  })

  it('writes a CHEDA reference on a question page of a notification with no type', () => {
    const data = { notificationType: null }

    hooks.context(viewContextForPage('reason-for-import', { data }))

    expect(data.notificationReference).toMatch(/^GB\.2026\.\d{7} - CHEDA$/)
  })

  it('saves and returns from what are you importing to the notification overview the page declares', () => {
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
