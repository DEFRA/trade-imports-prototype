import { afterEach, describe, expect, it, vi } from 'vitest'
import {
  amendStartedSession,
  CHED_LIVE_ANIMALS_REFERENCE,
  expectOneLogAmongOthers,
  expectOneLog,
  journeyContext,
  quietInfoLog,
  withLinkAddresses
} from '../../../test-support/converted-journey-context'
import { dashboardNotificationExample } from './heroku-only-data'
import { listedNotifications } from './dashboard-notifications'
import { CHED_REFERENCE_FORMAT } from './draft-reference'

const {
  speciesGroupsOf,
  notificationActionPagesOf
} = require('./notification-actions')
const { hasAmendChangedAnswers } = require('./notification-mode')

const homeAddress = '/home'
const deletedAddress = '/typed'

const { deleteNotificationPage, amendNotificationPage } =
  notificationActionPagesOf({
    unknownReferenceAddressOf: () => homeAddress,
    deletedNotificationAddressOf: () => deletedAddress
  })

const { viewContextForPage, pageWordsOf } = journeyContext(
  'sign-in-to-dashboard'
)

const [example] = listedNotifications({}, pageWordsOf('live-animals'), {
  notificationType: 'live-animals'
})

const contextFor = (pageId, reference, { data } = {}) =>
  viewContextForPage(pageId, { query: { reference }, data })

afterEach(() => {
  vi.restoreAllMocks()
})

describe('deleting a notification', () => {
  it('shows the named notification, with the number of animals its dashboard card shows, and the address to delete it', () => {
    const model = {}

    deleteNotificationPage.get(
      contextFor('delete-notification', example.reference),
      model
    )

    expect(model.summaryRows.map(({ value }) => value.text)).toEqual([
      example.reference,
      'Sheep (Ovis Aries), Goat (Capra Hircus)',
      '12',
      example.origin
    ])
    expect(model.deleteAction).toBe(
      `/sign-in-to-dashboard/delete-notification?reference=${example.reference}`
    )
  })

  it('redirects to the address given for an unknown reference and warns once with the reference', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
    const ctx = contextFor('delete-notification', 'GBN-NONE')

    expect(deleteNotificationPage.load(ctx)).toEqual({ redirect: homeAddress })
    expectOneLog(
      warn,
      'Notification not found, redirected to the dashboard',
      { reference: 'GBN-NONE' },
      ctx
    )
  })

  it('stores the deletion, logs once and returns to the address given for a deleted notification', () => {
    const info = quietInfoLog()
    const data = {}
    const ctx = contextFor('delete-notification', example.reference, { data })
    const { value } = deleteNotificationPage.validate(ctx)

    const outcome = deleteNotificationPage.process(ctx, value)

    expect(data.deletedNotificationReferences).toEqual([example.reference])
    expect(data.deletedNotificationReference).toBe(example.reference)
    expect(outcome).toEqual({ redirect: deletedAddress })
    expectOneLog(
      info,
      'Notification deleted',
      { reference: example.reference },
      ctx
    )
  })

  it('redirects to the address given for an unknown reference when the reference is already deleted', () => {
    const data = { deletedNotificationReferences: [example.reference] }

    const ctx = contextFor('delete-notification', example.reference, { data })

    expect(deleteNotificationPage.load(ctx)).toEqual({ redirect: homeAddress })
  })

  it('stores nothing for an unknown reference on confirming and warns once', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
    const data = {}
    const ctx = contextFor('delete-notification', 'GBN-NONE', { data })
    const { value } = deleteNotificationPage.validate(ctx)

    const outcome = deleteNotificationPage.process(ctx, value)

    expect(data.deletedNotificationReferences).toBeUndefined()
    expect(outcome).toEqual({ redirect: homeAddress })
    expectOneLog(
      warn,
      'Notification not found, redirected to the dashboard',
      { reference: 'GBN-NONE' },
      ctx
    )
  })

  it('follows the declared cancel link when its address changes', () => {
    const ctx = contextFor('delete-notification', example.reference)
    ctx.page.links = [{ goto: '/elsewhere/review', text: 'No, cancel' }]
    const model = {}

    deleteNotificationPage.get(ctx, model)

    expect(model.backLink).toBe(
      `/elsewhere/review?reference=${example.reference}`
    )
  })
})

describe('amending a notification', () => {
  it('shows the named notification with the declared confirm and cancel addresses', () => {
    const words = pageWordsOf('amend-notification')
    const model = {}

    amendNotificationPage.get(
      withLinkAddresses(contextFor('amend-notification', example.reference), {
        [words.confirm]: '/elsewhere/amend',
        [words.cancel]: '/elsewhere/review'
      }),
      model
    )

    expect(model.summaryRows[0].value.text).toBe(example.reference)
    expect(model.amendAction).toBe(
      `/elsewhere/amend?reference=${example.reference}`
    )
    expect(model.backLink).toBe(
      `/elsewhere/review?reference=${example.reference}`
    )
  })

  it('redirects to the address given for an unknown reference and warns once with the reference', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
    const ctx = contextFor('amend-notification', 'GBN-NONE')

    expect(amendNotificationPage.load(ctx)).toEqual({ redirect: homeAddress })
    expectOneLog(
      warn,
      'Notification not found, redirected to the dashboard',
      { reference: 'GBN-NONE' },
      ctx
    )
  })
})

describe('the notification actions of a journey that builds them all', () => {
  const journey = journeyContext('import-notification')
  const actions = notificationActionPagesOf({
    unknownReferenceAddressOf: () => homeAddress,
    deletedNotificationAddressOf: () => deletedAddress
  })
  const [submitted] = listedNotifications(
    journey.sessionWithSubmittedNotifications(1),
    journey.pageWordsOf('live-animals')
  )
  const actionContext = (pageId, { data, query = {} }) =>
    journey.contextForPage(pageId, { data, query })
  const sessionWithSubmitted = () =>
    journey.sessionWithSubmittedNotifications(1)

  it('amends on Yes, amend: the notification loaded with status Amend and the review opened, logged once', () => {
    const data = sessionWithSubmitted()
    const info = quietInfoLog()
    const ctx = actionContext('amend-notification', {
      data,
      query: { reference: submitted.reference }
    })

    const outcome = actions.amendNotificationPage.process(
      ctx,
      actions.amendNotificationPage.validate(ctx).value
    )

    expect(outcome).toEqual({
      redirect: journey.pageAddressOf('review-notification')
    })
    expect(data.amendedNotificationReference).toBe(submitted.reference)
    expect(data.notificationReference).toBe(submitted.reference)
    expect(data.countryOfOrigin).toBe(submitted.answers.countryOfOrigin)
    expectOneLog(info, 'Amend started', { reference: submitted.reference }, ctx)
  })

  it('keeps the answers the amend starts with, so only a changed answer counts as a change', () => {
    quietInfoLog()
    const data = sessionWithSubmitted()
    const ctx = actionContext('amend-notification', {
      data,
      query: { reference: submitted.reference }
    })

    actions.amendNotificationPage.process(
      ctx,
      actions.amendNotificationPage.validate(ctx).value
    )
    const changedOnStart = hasAmendChangedAnswers(data)
    data.countryOfOrigin = `${data.countryOfOrigin} changed`

    expect(data.answersBeforeAmend.countryOfOrigin).toBe(
      submitted.answers.countryOfOrigin
    )
    expect(changedOnStart).toBe(false)
    expect(hasAmendChangedAnswers(data)).toBe(true)
  })

  it('amends with no confirmation when resume is asked for', () => {
    quietInfoLog()
    const data = sessionWithSubmitted()

    const outcome = actions.amendNotificationPage.load(
      actionContext('amend-notification', {
        data,
        query: { reference: submitted.reference, resume: '1' }
      })
    )

    expect(outcome).toEqual({
      redirect: journey.pageAddressOf('review-notification')
    })
    expect(data.amendedNotificationReference).toBe(submitted.reference)
  })

  it('cancels an amend and returns to the review of the notification amended', () => {
    const submittedSession = sessionWithSubmitted()
    const info = quietInfoLog()
    const data = {
      ...submittedSession,
      notificationReference: submitted.reference,
      amendedNotificationReference: submitted.reference
    }
    const ctx = actionContext('cancel-amend', { data })

    expect(actions.cancelAmendPage.load(ctx)).toEqual({
      redirect: `${journey.pageAddressOf('review-notification')}?reference=${submitted.reference}`
    })
    expect(data.amendedNotificationReference).toBeUndefined()
    expect(data.submittedNotifications).toHaveLength(1)
    expectOneLog(
      info,
      'Amend cancelled',
      { reference: submitted.reference },
      ctx
    )
  })

  it('copies as new: a saved draft with a new reference and only the carried over answers, opening the overview', () => {
    const info = quietInfoLog()
    const data = sessionWithSubmitted()
    const ctx = actionContext('copy-as-new', {
      data,
      query: { reference: submitted.reference }
    })

    const outcome = actions.copyAsNewPage.load(ctx)

    expect(outcome).toEqual({
      redirect: journey.pageAddressOf('notification-hub')
    })
    expect(data.notificationReference).not.toBe(submitted.reference)
    expect(data.countryOfOrigin).toBe(submitted.answers.countryOfOrigin)
    expect(data.arrivalDateAtPort).toBeUndefined()
    expect(data.transporter).toBeUndefined()
    expect(data.draftNotifications[0].reference).toBe(
      data.notificationReference
    )
    expectOneLogAmongOthers(
      info,
      'Notification copied as new',
      {
        sourceReference: submitted.reference,
        reference: data.notificationReference
      },
      ctx
    )
  })

  it('copies a live animals example notification as new as a live animals notification', () => {
    quietInfoLog()
    const data = {}
    const liveAnimalsExample = listedNotifications(
      data,
      journey.pageWordsOf('live-animals')
    ).find(
      ({ answers, isAmend, categoryLabel }) =>
        !answers && !isAmend && categoryLabel === 'Live animals'
    )

    actions.copyAsNewPage.load(
      actionContext('copy-as-new', {
        data,
        query: { reference: liveAnimalsExample.reference }
      })
    )

    expect(data.notificationType).toBe('live-animals')
  })

  it('makes a template from a notification, opening the create template page, and its cancel returns to that review', () => {
    quietInfoLog()
    const data = sessionWithSubmitted()

    const made = actions.makeTemplatePage.load(
      actionContext('make-template', {
        data,
        query: { reference: submitted.reference }
      })
    )
    const madeFrom = data.templateBeingMade
    const cancelled = actions.cancelMakeTemplatePage.load(
      actionContext('cancel-make-template', { data })
    )

    expect(made).toEqual({ redirect: journey.pageAddressOf('create-template') })
    expect(madeFrom).toEqual({ madeFromReference: submitted.reference })
    expect(cancelled).toEqual({
      redirect: `${journey.pageAddressOf('review-notification')}?reference=${submitted.reference}`
    })
    expect(data.templateBeingMade).toBeUndefined()
  })

  it('redirects copy as new and make template on an unknown reference to the address given, warning once each', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
    const pages = [
      ['copy-as-new', actions.copyAsNewPage],
      ['make-template', actions.makeTemplatePage]
    ]

    for (const [pageId, page] of pages) {
      expect(
        page.load(
          actionContext(pageId, { data: {}, query: { reference: 'GBN-NONE' } })
        )
      ).toEqual({ redirect: homeAddress })
    }
    expect(warn).toHaveBeenCalledTimes(pages.length)
  })

  it('redirects a cancel with nothing in progress to the address given, warning once each', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})

    expect(
      actions.cancelAmendPage.load(actionContext('cancel-amend', { data: {} }))
    ).toEqual({ redirect: homeAddress })
    expect(
      actions.cancelMakeTemplatePage.load(
        actionContext('cancel-make-template', { data: {} })
      )
    ).toEqual({ redirect: homeAddress })
    expect(warn).toHaveBeenCalledTimes(2)
  })
})

describe('the species of a notification', () => {
  it('leaves out an unknown species id and warns once with the reference and the id', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
    const ctx = contextFor('delete-notification', example.reference)
    const { selectedSpecies } = dashboardNotificationExample(example)

    const groups = speciesGroupsOf(ctx, {
      reference: example.reference,
      selectedSpecies: ['no-such-species', ...selectedSpecies]
    })

    expect([...groups.keys()].length).toBeGreaterThan(0)
    expect(groups).toEqual(
      speciesGroupsOf(ctx, { reference: example.reference, selectedSpecies })
    )
    expect(warn).toHaveBeenCalledWith(
      'Species not found, left out of the commodity row',
      {
        journeyId: ctx.journey.id,
        pageId: ctx.page.id,
        reference: example.reference,
        speciesId: 'no-such-species'
      }
    )
  })
})

describe('the cancel amend of a journey that confirms it on its own page', () => {
  const journey = journeyContext('live-animals-research-round-2')
  const actions = notificationActionPagesOf({
    unknownReferenceAddressOf: () => homeAddress,
    deletedNotificationAddressOf: () => deletedAddress,
    referenceFormat: CHED_REFERENCE_FORMAT,
    confirmsCancelAmendOnItsOwnPage: true
  })
  const reviewAddress = journey.pageAddressOf('review-notification')
  const amendingSession = () =>
    amendStartedSession(CHED_LIVE_ANIMALS_REFERENCE, journey.completeSession())
  const cancelAmendContext = (data, query = {}) =>
    journey.contextForPage('cancel-amend', { data, query })
  const cancelAmendModelOf = (ctx) => {
    const model = {}
    actions.cancelAmendPage.get(ctx, model)
    return model
  }

  it('opens while amending with the amend kept, the amended answers summarised and a back link to the page it was opened from', () => {
    const data = amendingSession()
    const openedFrom = journey.pageAddressOf('notification-hub')
    const ctx = cancelAmendContext(data, { return: openedFrom })

    const loaded = actions.cancelAmendPage.load(ctx)
    const model = cancelAmendModelOf(ctx)

    expect(loaded).toBeUndefined()
    expect(data.amendedNotificationReference).toBe(CHED_LIVE_ANIMALS_REFERENCE)
    expect(model.summaryRows.map(({ value }) => value.text)).toEqual([
      CHED_LIVE_ANIMALS_REFERENCE,
      'Cattle (Bos Taurus)',
      '2',
      data.countryOfOrigin
    ])
    expect(model.backLink).toBe(openedFrom)
    expect(model.cancelAmendAction).toBe(journey.pageAddressOf('cancel-amend'))
  })

  it.each([
    ['outside the journey', '/import-notification/review-notification'],
    [
      'naming the cancel amend page',
      '/live-animals-research-round-2/cancel-amend?return=x'
    ]
  ])(
    'goes back to the review from a return %s, logging the refused return once',
    (_, refusedReturn) => {
      const info = quietInfoLog()
      const ctx = cancelAmendContext(amendingSession(), {
        return: refusedReturn
      })

      const { backLink } = cancelAmendModelOf(ctx)

      expect(backLink).toBe(reviewAddress)
      expectOneLog(
        info,
        'Return refused, the cancel amend returns to the review',
        { reference: CHED_LIVE_ANIMALS_REFERENCE, refusedReturn },
        ctx
      )
    }
  )

  it('cancels the amend when posted, returning to the review of the notification amended, logged once', () => {
    const info = quietInfoLog()
    const data = amendingSession()
    const ctx = cancelAmendContext(data)

    const outcome = actions.cancelAmendPage.process(ctx)

    expect(outcome).toEqual({
      redirect: `${reviewAddress}?${new URLSearchParams({ reference: CHED_LIVE_ANIMALS_REFERENCE })}`
    })
    expect(data.amendedNotificationReference).toBeUndefined()
    expectOneLog(
      info,
      'Amend cancelled',
      { reference: CHED_LIVE_ANIMALS_REFERENCE },
      ctx
    )
  })

  it('redirects opening with nothing amended to the address given and warns once', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
    const ctx = cancelAmendContext({})

    const opened = actions.cancelAmendPage.load(ctx)

    expect(opened).toEqual({ redirect: homeAddress })
    expectOneLog(warn, 'No notification is being amended, redirected', {}, ctx)
  })

  it('redirects posting with nothing amended to the address given and warns once', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
    const ctx = cancelAmendContext({})

    const posted = actions.cancelAmendPage.process(ctx)

    expect(posted).toEqual({ redirect: homeAddress })
    expectOneLog(warn, 'No notification is being amended, redirected', {}, ctx)
  })

  it('copies a notification as new under a new reference in the CHED format', () => {
    quietInfoLog()
    const data = {}
    const [chedExample] = listedNotifications(
      data,
      journey.pageWordsOf('live-animals'),
      { referenceFormat: CHED_REFERENCE_FORMAT }
    )

    actions.copyAsNewPage.load(
      journey.contextForPage('copy-as-new', {
        data,
        query: { reference: chedExample.reference }
      })
    )

    expect(data.draftNotifications[0].reference).toMatch(
      /^GB\.2026\.\d{7} - CHEDA$/
    )
  })
})
