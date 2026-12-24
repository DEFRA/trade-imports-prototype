import { describe, expect, it } from 'vitest'
import {
  journeyContext,
  modelOf,
  submitPage
} from '../../../test-support/converted-journey-context'

const hooks = require('./hooks')

const { viewContextForPage, pageAddressOf, pageWordsOf, completeSession } =
  journeyContext('live-animals-research-round-2')

const submittedFollowUpsOf = (data) =>
  modelOf(
    hooks['notification-submitted'],
    viewContextForPage('notification-submitted', { data })
  ).outstandingFollowUps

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

  it("saves and returns from what are you importing to the journey's own notification overview", () => {
    const outcome = submitPage(
      hooks['what-are-you-importing'],
      viewContextForPage('what-are-you-importing', { body: { action: 'hub' } })
    )

    expect(outcome).toEqual({ redirect: pageAddressOf('notification-hub') })
  })

  it('lists no follow-up on the submitted page once a health certificate is uploaded and the identification is complete', () => {
    const data = {
      ...completeSession(),
      uploadedDocuments: [{ id: 'doc-1', documentType: 'health-certificate' }]
    }

    expect(submittedFollowUpsOf(data)).toEqual([])
  })

  it("lists the page file's certificate follow-up on the submitted page while no document is uploaded", () => {
    expect(submittedFollowUpsOf(completeSession())).toEqual([
      pageWordsOf('notification-submitted').followUps.attachCertificate
    ])
  })

  it("asks for a manual address in the page file's manual fields, with no county and a country to select", () => {
    const model = modelOf(
      hooks['consignment-add-address'],
      viewContextForPage('consignment-add-address', {
        data: {},
        query: { section: 'place-of-origin' }
      })
    )

    const fieldWords = pageWordsOf('consignment-add-address').manualFields
    expect(model.addressFieldWords).toBe(fieldWords)
    expect(model.omitsCounty).toBe(true)
    expect(model.countryItems[0]).toEqual({
      value: '',
      text: fieldWords.selectCountry,
      selected: true
    })
  })
})

describe('the dashboards and notification actions of the journey', () => {
  const amendingSession = () => ({
    ...completeSession(),
    notificationReference: 'GB.2026.7963913 - CHEDA',
    amendedNotificationReference: 'GB.2026.7963913 - CHEDA'
  })

  it('lists the live animals dashboard in the CHED format, searching and captioning its cards', () => {
    const model = modelOf(
      hooks['live-animals'],
      viewContextForPage('live-animals', {
        data: {},
        query: { search: 'Alpaca' }
      })
    )

    expect(model.notifications.map(({ reference }) => reference)).toEqual([
      'GB.2026.7963926 - CHEDA'
    ])
    expect(model.notifications[0].caption).toBe('Live animals')
    expect(model.searchState.resultsText).toContain('Alpaca')
  })

  it('lists the actions in the CHED format', () => {
    const model = modelOf(
      hooks.actions,
      viewContextForPage('actions', { data: {} })
    )

    expect(model.list.notifications.length).toBeGreaterThan(0)
    expect(
      model.list.notifications.filter(
        ({ reference }) => !/^GB\.2026\.\d{7} - CHED[AP]$/.test(reference)
      )
    ).toEqual([])
  })

  it('opens the cancel amend page from a question page while amending, returning to that page', () => {
    const ctx = viewContextForPage('origin-of-the-import', {
      data: amendingSession()
    })

    hooks.context(ctx)

    expect(ctx.res.locals).toMatchObject({
      cancelAmendHref: `${pageAddressOf('cancel-amend')}?return=${encodeURIComponent(pageAddressOf('origin-of-the-import'))}`,
      cancelAmendOpensPage: true
    })
  })

  it('cancels the amend on the cancel amend page, returning to the review', () => {
    const data = amendingSession()

    const outcome = hooks['cancel-amend'].process(
      viewContextForPage('cancel-amend', { data })
    )

    expect(outcome).toEqual({
      redirect: `${pageAddressOf('review-notification')}?${new URLSearchParams({ reference: 'GB.2026.7963913 - CHEDA' })}`
    })
    expect(data.amendedNotificationReference).toBeUndefined()
  })
})
