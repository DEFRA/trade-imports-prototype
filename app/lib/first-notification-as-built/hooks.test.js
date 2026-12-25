import { afterEach, describe, expect, it, vi } from 'vitest'
import {
  journeyContext,
  quietInfoLog,
  submitPage
} from '../../../test-support/converted-journey-context'

const hooks = require('./hooks')

const { viewContextForPage, pageLinksOf } = journeyContext(
  'first-notification-as-built'
)

const declaredLinkAddress = (pageId, linkText) =>
  pageLinksOf(pageId).find(({ text }) => text === linkText).goto

afterEach(() => {
  vi.restoreAllMocks()
})

describe('the first notification as built hooks', () => {
  it.each(['transporter-add-private', 'transporter-add-commercial'])(
    'returns to the address %s declares for its Dashboard link when cancelled',
    async (pageId) => {
      quietInfoLog()
      const ctx = viewContextForPage(pageId, { body: { action: 'cancel' } })

      const { value } = await hooks[pageId].validate(ctx)
      const outcome = hooks[pageId].process(ctx, value)

      expect(outcome).toEqual({
        redirect: declaredLinkAddress(pageId, 'Dashboard')
      })
    }
  )

  it('saves and returns from what are you importing to the address its Notification overview link declares', () => {
    const outcome = submitPage(
      hooks['what-are-you-importing'],
      viewContextForPage('what-are-you-importing', { body: { action: 'hub' } })
    )

    expect(outcome).toEqual({
      redirect: declaredLinkAddress(
        'what-are-you-importing',
        'Notification overview'
      )
    })
  })
})
