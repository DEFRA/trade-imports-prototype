import { describe, expect, it } from 'vitest'
import { journeyContext } from '../../../test-support/converted-journey-context'

const { CHED_REFERENCE_FORMAT } = require('./draft-reference')
const { notificationContextHookOf } = require('./notification-context-hook')

const { viewContextForPage, pageAddressOf } = journeyContext(
  'live-animals-research-round-2'
)

const isOriginPage = (ctx) => ctx.page.id === 'origin-of-the-import'

const amendingSession = () => ({
  notificationType: 'live-animals',
  amendedNotificationReference: 'GB.2026.7963913 - CHEDA'
})

describe('a notification context hook', () => {
  const { context } = notificationContextHookOf({
    isNotificationPage: isOriginPage,
    referenceFormat: CHED_REFERENCE_FORMAT,
    modeOptions: { confirmsCancelAmendOnItsOwnPage: true }
  })

  it('draws a reference in its format and gives the view the amend mode on a notification page', () => {
    const ctx = viewContextForPage('origin-of-the-import', {
      data: amendingSession()
    })

    context(ctx)

    expect(ctx.data.notificationReference).toMatch(/^GB\.2026\.\d{7} - CHEDA$/)
    expect(ctx.res.locals).toMatchObject({
      cancelAmendHref: `${pageAddressOf('cancel-amend')}?return=${encodeURIComponent(pageAddressOf('origin-of-the-import'))}`,
      cancelAmendOpensPage: true
    })
  })

  it('records a reference drawn before the type on a notification page', () => {
    const ctx = viewContextForPage('origin-of-the-import', { data: {} })

    context(ctx)

    expect(ctx.data.referenceDrawnBeforeType).toBe(
      ctx.data.notificationReference
    )
  })

  it('leaves the session and the view untouched on any other page', () => {
    const data = amendingSession()
    const ctx = viewContextForPage('what-are-you-importing', { data })

    context(ctx)

    expect(data).toEqual(amendingSession())
    expect(ctx.res.locals.cancelAmendHref).toBeUndefined()
  })

  it('draws a reference in the GBN format when given no format', () => {
    const ctx = viewContextForPage('origin-of-the-import', { data: {} })

    notificationContextHookOf({ isNotificationPage: isOriginPage }).context(ctx)

    expect(ctx.data.notificationReference).toMatch(/^GBN-AG-26-[A-Z0-9]{6}$/)
  })
})
