import { afterEach, describe, expect, it, vi } from 'vitest'
import {
  expectOneLog,
  journeyContext
} from '../../../test-support/converted-journey-context'
import { dashboardNotificationExample } from '../converted-heroku/heroku-only-data'
import { listedExamples } from '../converted-heroku/notification-examples'

const hooks = require('./hooks')

const reviewPage = hooks['review-notification']
const { contextForPage, pageWordsOf } = journeyContext('sign-in-to-dashboard')

const reviewWords = () => pageWordsOf('review-notification')
const exampleOf = (variant) =>
  listedExamples({}, pageWordsOf('live-animals').dashboard).find(
    ({ reviewVariant }) => reviewVariant === variant
  )

const reviewContextFor = (reference, { data = {} } = {}) => ({
  ...contextForPage('review-notification', { query: { reference }, data }),
  res: { locals: { importType: 'live-animals' } }
})

const reviewedModelOf = (ctx) => {
  const model = {}
  reviewPage.get(ctx, model)
  return model
}

const cardsOf = (model) => model.sections.flatMap(({ cards }) => cards)

afterEach(() => {
  vi.restoreAllMocks()
})

describe('reviewing a dashboard notification by its reference', () => {
  it('shows a submitted notification read only, with its status, date, its amend and delete actions on the journey pages and its template and copy actions on the lifted ones', () => {
    const example = exampleOf('submitted')
    const ctx = reviewContextFor(example.reference)
    const liftedAddressOf = (linkText) =>
      `${ctx.page.links.find(({ text }) => text === linkText).goto}?reference=${example.reference}`

    expect(reviewPage.load(ctx)).toBeUndefined()
    const model = reviewedModelOf(ctx)

    expect(model.readOnly).toBe(true)
    expect(cardsOf(model).every(({ changeHref }) => !changeHref)).toBe(true)
    expect(model.recordHeader.reference).toBe(example.reference)
    expect(model.recordHeader.statusText).toBe(
      reviewWords().recordHeader.statuses.submitted
    )
    expect(model.recordHeader.warning).toBeUndefined()
    expect(model.continueHref).toBeUndefined()
    expect(model.recordHeader.dateValue).toBe(example.dateSubmitted)
    expect(model.recordHeader.actions).toEqual([
      {
        text: 'Amend',
        href: `/sign-in-to-dashboard/amend-notification?reference=${example.reference}`
      },
      {
        text: 'Make template',
        href: liftedAddressOf('Make template')
      },
      {
        text: 'Copy as new',
        href: liftedAddressOf('Copy as new')
      },
      {
        text: 'Delete',
        href: `/sign-in-to-dashboard/delete-notification?reference=${example.reference}`
      }
    ])
  })

  it('warns that an action required notification needs its health certificate and continues to the overview', () => {
    vi.spyOn(console, 'info').mockImplementation(() => {})
    const example = exampleOf('action-required')
    const ctx = reviewContextFor(example.reference)

    reviewPage.load(ctx)
    const model = reviewedModelOf(ctx)

    expect(model.recordHeader.warning).toBe(
      reviewWords().recordHeader.warnings.certificate
    )
    expect(model.continueHref).toBe('/sign-in-to-dashboard/notification-hub')
  })

  it('loads no record for a notification being amended, redirecting to the dashboard and leaving the session as it was', () => {
    vi.spyOn(console, 'warn').mockImplementation(() => {})
    const amendExample = listedExamples(
      {},
      pageWordsOf('live-animals').dashboard
    ).find(({ isAmend }) => isAmend)
    const data = { notificationReference: 'GBN-OWN-1' }
    const ctx = reviewContextFor(amendExample.reference, { data })

    expect(reviewPage.load(ctx)).toEqual({
      redirect: '/sign-in-to-dashboard/live-animals'
    })
    expect(data).toEqual({ notificationReference: 'GBN-OWN-1' })
  })

  it('shows the answers of the notification, leaving the visitor session as it was', () => {
    const example = exampleOf('submission-complete')
    const data = { notificationReference: 'GBN-OWN-1' }
    const ctx = reviewContextFor(example.reference, { data })

    reviewPage.load(ctx)
    const model = reviewedModelOf(ctx)

    const originCard = cardsOf(model).find(
      ({ title }) => title === reviewWords().origin.title
    )
    expect(originCard.rows[0].value).toBe(
      dashboardNotificationExample(example).countryOfOrigin
    )
    expect(data).toEqual({ notificationReference: 'GBN-OWN-1' })
  })

  it('loads a draft into the session, logs once and offers its continue button', () => {
    const info = vi.spyOn(console, 'info').mockImplementation(() => {})
    const example = exampleOf('draft')
    const data = { notificationReference: 'GBN-OWN-1' }
    const ctx = reviewContextFor(example.reference, { data })

    reviewPage.load(ctx)
    const model = reviewedModelOf(ctx)

    expect(data.notificationReference).toBe(example.reference)
    expect(model.readOnly).toBe(false)
    expect(model.recordHeader.dateValue).toBe(example.dateCreated)
    expect(model.recordHeader.actions.map(({ text }) => text)).toEqual([
      'Make template',
      'Copy as new',
      'Delete'
    ])
    expectOneLog(
      info,
      'Notification loaded into the session for review',
      { reference: example.reference },
      ctx
    )
  })

  it('redirects to the dashboard and warns once with the reference when it is unknown', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
    const ctx = reviewContextFor('GBN-NONE')

    expect(reviewPage.load(ctx)).toEqual({
      redirect: '/sign-in-to-dashboard/live-animals'
    })
    expectOneLog(
      warn,
      'Notification not found, redirected to the dashboard',
      { reference: 'GBN-NONE' },
      ctx
    )
  })

  it('reviews the visitor notification by commodity, offering to delete it, when the query names no reference', () => {
    const ctx = reviewContextFor('', {
      data: { notificationReference: 'GBN-OWN-1' }
    })

    expect(reviewPage.load(ctx)).toBeUndefined()
    const model = reviewedModelOf(ctx)

    expect(model.recordHeader).toBeUndefined()
    expect(model.readOnly).toBeUndefined()
    expect(model.deleteHref).toBe(
      '/sign-in-to-dashboard/delete-notification?reference=GBN-OWN-1'
    )
    expect(model.sections.find(({ id }) => id === 'addresses').heading).toBe(
      reviewWords().sections.addresses
    )
  })
})
