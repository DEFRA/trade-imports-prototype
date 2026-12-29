import { afterEach, describe, expect, it, vi } from 'vitest'
import {
  FIRST_NOTIFICATION_PAGE_IDS,
  hookedPageIdsOf,
  journeyContext,
  quietInfoLog,
  submitPage
} from '../../../test-support/converted-journey-context'

const hooks = require('./hooks')
const { CHED_REFERENCE_FORMAT } = require('../converted-heroku/draft-reference')

const { contextWith, pageLinksOf, viewContextForPage } = journeyContext(
  'live-animals-research-round-1'
)

const declaredLinkGotoOf = (pageId, linkText) =>
  pageLinksOf(pageId).find(({ text }) => text === linkText).goto

afterEach(() => {
  vi.restoreAllMocks()
})

describe('the live animals research round 1 hooks', () => {
  it('writes a CHEDA draft reference on a page of a notification with none', () => {
    const ctx = contextWith({ data: {} })

    hooks.context(ctx)

    expect(ctx.data.notificationReference).toMatch(
      new RegExp(`^${CHED_REFERENCE_FORMAT.source}$`)
    )
    expect(ctx.data.notificationReference).toMatch(/ - CHEDA$/)
  })

  it('returns to the Dashboard address the add private transporter page declares when it is cancelled', async () => {
    quietInfoLog()
    const ctx = viewContextForPage('transporter-add-private', {
      body: { action: 'cancel' }
    })

    const { value } = await hooks['transporter-add-private'].validate(ctx)
    const outcome = hooks['transporter-add-private'].process(ctx, value)

    expect(outcome).toEqual({
      redirect: declaredLinkGotoOf('transporter-add-private', 'Dashboard')
    })
  })

  it('saves and returns from what are you importing to the Notification overview address the page declares', () => {
    const outcome = submitPage(
      hooks['what-are-you-importing'],
      viewContextForPage('what-are-you-importing', { body: { action: 'hub' } })
    )

    expect(outcome).toEqual({
      redirect: declaredLinkGotoOf(
        'what-are-you-importing',
        'Notification overview'
      )
    })
  })

  it('holds the hooks of the first notification pages', () => {
    expect(hookedPageIdsOf(hooks)).toEqual(FIRST_NOTIFICATION_PAGE_IDS)
  })
})
