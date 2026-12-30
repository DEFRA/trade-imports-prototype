import { afterEach, describe, expect, it, vi } from 'vitest'
import {
  amendInProgressSession,
  amendStartedSession,
  journeyContext,
  createNotificationThrough,
  modelOf,
  quietInfoLog,
  templateBeingMadeSession
} from '../../../test-support/converted-journey-context'

const { CHED_REFERENCE_FORMAT } = require('./draft-reference')

afterEach(() => {
  vi.restoreAllMocks()
})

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

  it('continues past a question left blank while a template is made, and refuses it otherwise', () => {
    const { pages } = notificationPagesOf(fixedOptions)
    const blankArrival = (data) =>
      pages['arrival-details'].validate(
        contextForPage('arrival-details', {
          data,
          body: { meansOfTransport: '' }
        })
      )

    expect(blankArrival(templateBeingMadeSession()).ok).toBe(true)
    expect(blankArrival({}).ok).toBe(false)
  })

  it.each([
    ['the CHED format', CHED_REFERENCE_FORMAT, /^GB\.2026\.\d{7} - CHEDA$/],
    ['no format', undefined, /^GBN-AG-26-[A-Z0-9]{6}$/]
  ])(
    'starts a notification from the notification type page with a draft reference in the format of a map built with %s',
    (_, referenceFormat, expectedReference) => {
      quietInfoLog()
      const { pages } = notificationPagesOf({
        ...fixedOptions,
        referenceFormat
      })

      const { data } = createNotificationThrough(
        pages['notification-type'],
        'cross-journey-dashboard',
        { query: { category: 'live-animals' } }
      )

      expect(data.notificationReference).toMatch(expectedReference)
    }
  )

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

describe('the overview and the review by mode', () => {
  const { contextForPage, pageWordsOf, pageAddressOf } = journeyContext(
    'import-notification'
  )
  const { pages } = notificationPagesOf(fixedOptions)
  const hubWords = pageWordsOf('notification-hub')
  const reviewWords = pageWordsOf('review-notification')

  const notificationPageModelOf = (pageId, data) =>
    modelOf(pages[pageId], contextForPage(pageId, { data }))

  it('offers to review the template or return to the templates while a template is made, with no documents task', () => {
    const model = notificationPageModelOf(
      'notification-hub',
      templateBeingMadeSession({ name: 'Cattle' })
    )

    expect(model.tasklistHeading).toBe(hubWords.template.tasklistHeading)
    expect(model.primaryAction).toEqual({
      text: hubWords.template.review,
      href: pageAddressOf('review-notification')
    })
    expect(model.secondaryAction).toEqual({
      text: hubWords.template.returnToTemplates,
      href: pageAddressOf('templates')
    })
    expect(model.sections.map(({ title }) => title)).toEqual([
      hubWords.sections.about.title,
      hubWords.sections.goods.title,
      hubWords.sections.transport.title,
      hubWords.template.sectionTitles.addresses
    ])
  })

  it('offers to review and submit or return to the dashboard out of the mode', () => {
    const model = notificationPageModelOf('notification-hub', {})

    expect(model.tasklistHeading).toBe(hubWords.tasklistHeading)
    expect(model.primaryAction).toEqual({
      text: hubWords.reviewAndSubmit,
      href: pageAddressOf('review-notification')
    })
    expect(model.secondaryAction.href).toBe('/somewhere/dashboard')
  })

  it('reviews a template with its heading, no errors, no arrival date or documents, and save and discard', () => {
    const model = notificationPageModelOf(
      'review-notification',
      templateBeingMadeSession({ name: 'Cattle' })
    )

    expect(model.heading).toBe(reviewWords.template.heading)
    expect(model.errorList).toEqual([])
    expect(model.saveTemplateText).toBe(reviewWords.template.save)
    expect(model.saveTemplateHref).toBe(pageAddressOf('save-template'))
    expect(model.deleteHref).toBe(pageAddressOf('discard-template'))
    expect(model.sections.map(({ id }) => id)).toEqual([
      'about',
      'goods',
      'transport',
      'addresses'
    ])
    const transport = model.sections.find(({ id }) => id === 'transport')
    const transportRowKeys = transport.cards.flatMap(({ rows = [] }) =>
      rows.map(({ key }) => key)
    )
    expect(transportRowKeys).toContain(reviewWords.arrival.portOfEntry)
    expect(transportRowKeys).not.toContain(reviewWords.arrival.arrivalDate)
  })

  it('reviews an amend with unanswered questions with no errors on any card or row, and no save template', () => {
    const model = notificationPageModelOf(
      'review-notification',
      amendInProgressSession('GBN-AG-26-AMEND1')
    )

    expect(model.errorList).toEqual([])
    expect(flaggedWithError(model.sections)).toEqual([])
    expect(model.saveTemplateHref).toBeUndefined()
  })

  it('gives the amend review the changed heading once an answer differs, and no heading of its own until then', () => {
    const answers = { countryOfOrigin: 'France' }
    const unchanged = amendStartedSession('GBN-AG-26-AMEND1', answers)
    const changed = amendStartedSession('GBN-AG-26-AMEND1', answers)
    changed.countryOfOrigin = 'Spain'

    expect(
      notificationPageModelOf('review-notification', unchanged).heading
    ).toBeUndefined()
    expect(
      notificationPageModelOf('review-notification', changed).heading
    ).toBe(reviewWords.amend.changedHeading)
  })

  it('reviews a notification with its errors', () => {
    const model = notificationPageModelOf('review-notification', {})

    expect(model.errorList.length).toBeGreaterThan(0)
  })

  it('saves the visitor notification as a draft with its reference when the overview loads out of any mode', () => {
    quietInfoLog()
    const data = { notificationReference: 'GBN-AG-26-OWN1' }

    pages['notification-hub'].load(contextForPage('notification-hub', { data }))

    expect(data.draftNotifications.map(({ reference }) => reference)).toEqual([
      'GBN-AG-26-OWN1'
    ])
  })

  it('saves no draft when the overview loads while a template is made or a notification amended', () => {
    quietInfoLog()
    const sessions = [
      templateBeingMadeSession({ notificationReference: 'GBN-AG-26-TPL1' }),
      amendInProgressSession('GBN-AG-26-AMEND1')
    ]

    for (const data of sessions) {
      pages['notification-hub'].load(
        contextForPage('notification-hub', { data })
      )
    }

    expect(sessions.map((data) => data.draftNotifications)).toEqual([
      undefined,
      undefined
    ])
  })
})

function flaggedWithError(value) {
  if (Array.isArray(value)) {
    return value.flatMap(flaggedWithError)
  }
  if (!value || typeof value !== 'object') {
    return []
  }
  const own = value.hasError === true ? [value] : []
  return [...own, ...Object.values(value).flatMap(flaggedWithError)]
}
