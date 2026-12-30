import { afterEach, describe, expect, it, vi } from 'vitest'
import {
  amendInProgressSession,
  amendStartedSession,
  expectOneLog,
  journeyContext,
  quietInfoLog,
  submitPage,
  templateBeingMadeSession
} from '../../../test-support/converted-journey-context'

afterEach(() => {
  vi.restoreAllMocks()
})

const {
  applyCancelAmendAddress,
  hasAmendChangedAnswers,
  isAmending,
  isMakingTemplate,
  maySaveDraft,
  notificationStatusOf,
  recordStatusOf,
  refusingOnlyGivenAnswersWhileMakingTemplate
} = require('./notification-mode')
const {
  CHED_REFERENCE_FORMAT,
  isReferenceDrawnBeforeType,
  recordReferenceDrawnBeforeType
} = require('./draft-reference')
const { arrivalDetailsPage } = require('./arrival-details')
const { notificationPagesOf } = require('./notification-pages')

const { contextForPage, viewContextForPage, pageWordsOf, pageAddressOf } =
  journeyContext('import-notification')

const statusWords = pageWordsOf('notification-hub').notificationStatus
const typeNames = pageWordsOf('notification-hub').notificationTypeNames

describe('the notification mode', () => {
  it('tells a template being made, an amend in progress and neither apart', () => {
    const making = templateBeingMadeSession({ name: 'Cattle' })
    const amending = amendInProgressSession('GBN-AG-26-AMEND1')
    const neither = {}

    expect([making, amending, neither].map(isMakingTemplate)).toEqual([
      true,
      false,
      false
    ])
    expect([making, amending, neither].map(isAmending)).toEqual([
      false,
      true,
      false
    ])
  })

  it('says an amend changed its answers only once an answer differs from those it started with', () => {
    const unchanged = amendStartedSession('GBN-AG-26-AMEND1', {
      countryOfOrigin: 'France',
      selectedSpecies: ['sheep']
    })
    const changed = amendStartedSession('GBN-AG-26-AMEND1', {
      countryOfOrigin: 'France',
      selectedSpecies: ['sheep']
    })
    changed.countryOfOrigin = 'Spain'
    const added = amendStartedSession('GBN-AG-26-AMEND1', {
      countryOfOrigin: 'France'
    })
    added.internalReference = 'REF-1'

    expect([unchanged, changed, added].map(hasAmendChangedAnswers)).toEqual([
      false,
      true,
      true
    ])
  })

  it('does not count the address book or the notification status as an amend change', () => {
    const data = amendStartedSession('GBN-AG-26-AMEND1', {
      countryOfOrigin: 'France',
      notificationStatus: 'Submitted',
      addressBookAddedAddresses: []
    })
    data.addressBookAddedAddresses.push({ id: 'added-1', name: 'Farm Ltd' })
    data.notificationStatus = 'Amend'

    expect(hasAmendChangedAnswers(data)).toBe(false)
  })

  it('does not count recording a typeless amended notification reference as drawn before its type as an amend change', () => {
    const data = amendStartedSession('GB.2026.7963913 - CHEDA', {
      countryOfOrigin: 'France'
    })
    recordReferenceDrawnBeforeType(data, { format: CHED_REFERENCE_FORMAT })

    expect(isReferenceDrawnBeforeType(data)).toBe(true)
    expect(hasAmendChangedAnswers(data)).toBe(false)
  })

  it('says no amend changed its answers when no notification is amended', () => {
    const notAmended = { countryOfOrigin: 'Spain', answersBeforeAmend: {} }

    expect(hasAmendChangedAnswers(notAmended)).toBe(false)
  })

  it('lets the draft be saved only while no template is made and no notification amended', () => {
    expect(maySaveDraft({})).toBe(true)
    expect(maySaveDraft(templateBeingMadeSession())).toBe(false)
    expect(maySaveDraft(amendInProgressSession('GBN-AG-26-AMEND1'))).toBe(false)
  })
})

describe('the status line of the visitor notification', () => {
  it('is Template, with the template name as its reference, while a template is made', () => {
    expect(
      notificationStatusOf(
        templateBeingMadeSession({
          name: 'Cattle',
          notificationReference: 'GBN-AG-26-DRAFT1'
        }),
        statusWords,
        typeNames
      )
    ).toEqual({
      text: statusWords.template,
      kind: 'template',
      reference: 'Cattle'
    })
  })

  it('is Amend, with the type name, reference and cancel amend address, while a notification is amended', () => {
    expect(
      notificationStatusOf(
        amendInProgressSession('GBN-AG-26-AMEND1', {
          notificationType: 'live-animals'
        }),
        statusWords,
        typeNames,
        '/import-notification/cancel-amend'
      )
    ).toEqual({
      text: statusWords.amend,
      kind: 'amend',
      reference: `${typeNames['live-animals']} - GBN-AG-26-AMEND1`,
      cancelAmendHref: '/import-notification/cancel-amend'
    })
  })

  it('is Draft, with the bare reference when no type is chosen, otherwise', () => {
    expect(
      notificationStatusOf(
        {
          notificationReference: 'GBN-AG-26-DRAFT1',
          notificationStatus: 'Draft'
        },
        statusWords,
        typeNames
      )
    ).toEqual({
      text: statusWords.draft,
      kind: 'draft',
      reference: 'GBN-AG-26-DRAFT1'
    })
  })

  it('shows a record as its status words, of kind notification, with no reference', () => {
    expect(recordStatusOf('Submitted')).toEqual({
      text: 'Submitted',
      kind: 'notification',
      reference: ''
    })
  })
})

describe('the cancel amend address given to a page view', () => {
  const localsAfterApplying = (pageId, data) => {
    const ctx = viewContextForPage(pageId, { data })
    applyCancelAmendAddress(ctx)
    return ctx.res.locals
  }

  it.each(['transporter-type', 'review-notification'])(
    'is the cancel amend link the review declares on %s, while a notification is amended',
    (pageId) => {
      expect(
        localsAfterApplying(pageId, amendInProgressSession('GBN-AG-26-AMEND1'))
      ).toEqual({ cancelAmendHref: pageAddressOf('cancel-amend') })
    }
  )

  it.each(['transporter-type', 'review-notification'])(
    'is not given on %s while no notification is amended',
    (pageId) => {
      expect(localsAfterApplying(pageId, {})).toEqual({})
    }
  )
})

describe('the cancel amend address given to a page view of a journey that confirms the cancel on its own page', () => {
  const round2 = journeyContext('live-animals-research-round-2')
  const localsAfterApplying = (pageId, data) => {
    const ctx = round2.viewContextForPage(pageId, { data })
    applyCancelAmendAddress(ctx, { confirmsCancelAmendOnItsOwnPage: true })
    return ctx.res.locals
  }

  it.each(['transporter', 'review-notification'])(
    'opens the cancel amend page the review declares from %s, with that page as its return, while a notification is amended',
    (pageId) => {
      expect(
        localsAfterApplying(pageId, amendInProgressSession('GBN-AG-26-AMEND1'))
      ).toEqual({
        cancelAmendHref: `${round2.pageAddressOf('cancel-amend')}?return=${encodeURIComponent(round2.pageAddressOf(pageId))}`,
        cancelAmendOpensPage: true
      })
    }
  )

  it('is not given while no notification is amended', () => {
    expect(localsAfterApplying('review-notification', {})).toEqual({})
  })
})

describe('a question page while a template is made', () => {
  const page = refusingOnlyGivenAnswersWhileMakingTemplate(arrivalDetailsPage)
  const arrivalContext = (data, body) =>
    contextForPage('arrival-details', { data, body })

  it('accepts the page when the only refused answer was left blank, logging the blank fields once', () => {
    const info = quietInfoLog()
    const ctx = arrivalContext(templateBeingMadeSession(), {
      meansOfTransport: ''
    })
    const refusedFields = Object.keys(arrivalDetailsPage.validate(ctx).errors)

    const result = page.validate(ctx)

    expect(result.ok).toBe(true)
    expect(result.value.answers.meansOfTransport).toBe('')
    expect(refusedFields).toContain('meansOfTransport')
    expectOneLog(
      info,
      'Blank answers accepted while making a template',
      { fields: refusedFields },
      ctx
    )
  })

  it('keeps refusing an answer the visitor gave that is not valid', () => {
    const result = page.validate(
      arrivalContext(templateBeingMadeSession(), {
        meansOfTransport: 'not-a-listed-means'
      })
    )

    expect(result.ok).toBe(false)
    expect(Object.keys(result.errors)).toEqual(['meansOfTransport'])
    expect(result.error).toBe(
      pageWordsOf('arrival-details').errors.meansOfTransport
    )
  })

  it('refuses a blank answer when no template is made', () => {
    const result = page.validate(arrivalContext({}, { meansOfTransport: '' }))

    expect(result.ok).toBe(false)
    expect(result.error).toBe(
      pageWordsOf('arrival-details').errors.meansOfTransport
    )
  })
})

describe('a question page while a notification is amended', () => {
  const { pages } = notificationPagesOf({
    dashboardAddressOf: () => '/somewhere/dashboard'
  })
  const originContext = (data, action) =>
    contextForPage('origin-of-the-import', {
      data,
      body: {
        action,
        countryOfOrigin: 'France',
        regionOfOriginRequired: 'No',
        internalReference: ''
      }
    })

  it('stores the answers and returns to the review on save and return, logging once', () => {
    const info = quietInfoLog()
    const data = amendInProgressSession('GBN-AG-26-7K8M2P')
    const ctx = originContext(data, 'review')

    const outcome = submitPage(pages['origin-of-the-import'], ctx)

    expect(outcome).toEqual({ redirect: pageAddressOf('review-notification') })
    expect(data.countryOfOrigin).toBe('France')
    expectOneLog(
      info,
      'Amended page saved, returning to the review',
      { reference: data.amendedNotificationReference },
      ctx
    )
  })

  it('redirects nowhere of its own on save and continue, leaving the next page to the journey', () => {
    const outcome = submitPage(
      pages['origin-of-the-import'],
      originContext(amendInProgressSession('GBN-AG-26-7K8M2P'), 'continue')
    )

    expect(outcome).toBeUndefined()
  })
})

describe('the shipment pages while a template is made', () => {
  const { pages } = notificationPagesOf({
    dashboardAddressOf: () => '/somewhere/dashboard'
  })

  it.each([
    ['upload-documents', 'notification-hub'],
    ['declaration', 'review-notification'],
    ['notification-submitted', 'review-notification']
  ])('redirects %s to %s, logging once', (pageId, redirectPageId) => {
    const info = quietInfoLog()
    const ctx = contextForPage(pageId, { data: templateBeingMadeSession() })

    expect(pages[pageId].load(ctx)).toEqual({
      redirect: pageAddressOf(redirectPageId)
    })
    expectOneLog(
      info,
      'Page left out of the template, redirected',
      { redirectPageId },
      ctx
    )
  })

  it('shows the upload documents page out of the mode', () => {
    const ctx = contextForPage('upload-documents')

    expect(pages['upload-documents'].load?.(ctx)).toBeUndefined()
  })
})
