import { afterEach, describe, expect, it, vi } from 'vitest'
import {
  amendInProgressSession,
  CHED_LIVE_ANIMALS_REFERENCE,
  expectOneLog,
  germinalPackagesSession,
  journeyContext,
  quietInfoLog,
  templateBeingMadeSession,
  useFixedClock
} from '../../../test-support/converted-journey-context'
import {
  listedNotificationOf,
  listedNotificationRecordOf,
  listedNotifications,
  saveDraftNotification,
  submittedRecordOf
} from './dashboard-notifications'
import { CHED_REFERENCE_FORMAT } from './draft-reference'
import {
  exampleNotifications,
  exampleReferencesIn
} from './notification-examples'

const {
  completeSession,
  contextWith,
  pageWordsOf,
  sessionWithDraftNotifications,
  sessionWithSubmittedNotifications
} = journeyContext('import-notification')

const dashboardPageWords = () => pageWordsOf('live-animals')

const exampleReferences = () =>
  exampleNotifications(dashboardPageWords().dashboard).map(
    ({ reference }) => reference
  )

afterEach(() => {
  vi.restoreAllMocks()
})

describe('saving the visitor draft', () => {
  useFixedClock()

  it('records the draft first with its reference, creation time and answers, and logs it once', () => {
    const info = quietInfoLog()
    const data = { ...completeSession(), notificationReference: 'GBN-NEW-1' }
    const ctx = contextWith({ data })

    saveDraftNotification(ctx)

    expect(data.draftNotifications).toEqual([
      {
        reference: 'GBN-NEW-1',
        createdAt: new Date(2026, 11, 17).toISOString(),
        snapshot: { ...completeSession(), notificationReference: 'GBN-NEW-1' }
      }
    ])
    expectOneLog(
      info,
      'Draft notification saved',
      { reference: 'GBN-NEW-1' },
      ctx
    )
  })

  it('replaces an earlier draft of the same reference, keeping when it was created', () => {
    quietInfoLog()
    const data = sessionWithDraftNotifications(2)
    const [latest, earliest] = data.draftNotifications
    data.notificationReference = earliest.reference
    data.countryOfOrigin = 'Spain'

    saveDraftNotification(contextWith({ data }))

    expect(
      data.draftNotifications.map(({ reference, createdAt }) => ({
        reference,
        createdAt
      }))
    ).toEqual([
      { reference: earliest.reference, createdAt: earliest.createdAt },
      { reference: latest.reference, createdAt: latest.createdAt }
    ])
    expect(data.draftNotifications[0].snapshot.countryOfOrigin).toBe('Spain')
  })

  it('leaves the drafts, submitted notifications and deletions out of the saved answers', () => {
    quietInfoLog()
    const data = sessionWithSubmittedNotifications(1)
    data.deletedNotificationReferences = ['GBN-GONE-1']
    data.notificationReference = 'GBN-NEW-1'

    saveDraftNotification(contextWith({ data }))

    const [{ snapshot }] = data.draftNotifications
    expect(
      [
        'draftNotifications',
        'submittedNotifications',
        'deletedNotificationReferences'
      ].filter((key) => Object.hasOwn(snapshot, key))
    ).toEqual([])
  })

  it('saves no draft while a template is made or a notification amended, and logs once each', () => {
    const info = quietInfoLog()
    const sessions = [
      templateBeingMadeSession({ notificationReference: 'GBN-NEW-1' }),
      amendInProgressSession('GBN-NEW-2')
    ]

    for (const data of sessions) {
      info.mockClear()
      const ctx = contextWith({ data })
      saveDraftNotification(ctx)
      expectOneLog(
        info,
        'Draft not saved while making a template or amending',
        { reference: data.notificationReference },
        ctx
      )
    }

    expect(sessions.map((data) => data.draftNotifications)).toEqual([
      undefined,
      undefined
    ])
  })
})

describe('the notifications the dashboards list', () => {
  useFixedClock()

  it('lists the drafts, then the submitted notifications, then the examples', () => {
    quietInfoLog()
    const data = {
      ...sessionWithSubmittedNotifications(1),
      draftNotifications: sessionWithDraftNotifications(1).draftNotifications
    }

    expect(
      listedNotifications(data, dashboardPageWords()).map(
        ({ reference }) => reference
      )
    ).toEqual(['GBN-DRAFT-1', 'GBN-TEST-1', ...exampleReferences()])
  })

  it('shows a draft as a live animals draft card with its commodity, quantity, origin and arrival', () => {
    quietInfoLog()
    const data = sessionWithDraftNotifications(1)
    const words = dashboardPageWords()

    expect(listedNotificationOf(data, words, 'GBN-DRAFT-1')).toMatchObject({
      reviewVariant: 'draft',
      isAmend: false,
      categoryLabel: words.notificationTypeNames['live-animals'],
      quantityLabel: words.dashboard.liveAnimalsQuantity,
      quantityValue: '2',
      origin: 'France',
      arrivalDateDisplay: '16/06/2027',
      dateCreated: '17 December 2026',
      cardVariant: 'default',
      needsAction: false
    })
  })

  it('labels the quantity of a germinal products draft card with the germinal quantity words', () => {
    quietInfoLog()
    const data = germinalPackagesSession('GBN-GERMINAL-1', '24')
    saveDraftNotification(contextWith({ data }))
    const words = dashboardPageWords()

    expect(listedNotificationOf(data, words, 'GBN-GERMINAL-1')).toMatchObject({
      categoryLabel: words.notificationTypeNames['germinal-products'],
      quantityLabel: words.dashboard.germinalQuantity,
      quantityValue: '24'
    })
  })

  it('leaves out every notification deleted in the session', () => {
    quietInfoLog()
    const data = sessionWithDraftNotifications(1)
    const [firstExample] = exampleReferences()
    data.deletedNotificationReferences = ['GBN-DRAFT-1', firstExample]

    expect(
      listedNotifications(data, dashboardPageWords()).map(
        ({ reference }) => reference
      )
    ).toEqual(exampleReferences().slice(1))
  })

  it('keeps only the notifications of the type given', () => {
    quietInfoLog()
    const data = sessionWithDraftNotifications(1)
    const words = dashboardPageWords()
    const germinalName = words.notificationTypeNames['germinal-products']

    const germinal = listedNotifications(data, words, {
      notificationType: 'germinal-products'
    })

    expect(germinal.map(({ categoryLabel }) => categoryLabel)).toEqual(
      germinal.map(() => germinalName)
    )
    expect(germinal.map(({ reference }) => reference)).not.toContain(
      'GBN-DRAFT-1'
    )
    expect(
      listedNotifications(data, words, { notificationType: 'live-animals' })[0]
        .reference
    ).toBe('GBN-DRAFT-1')
  })

  it('lists a germinal products example on the germinal products dashboard only', () => {
    const words = dashboardPageWords()
    const germinalExample = exampleNotifications(words.dashboard).find(
      ({ categoryLabel }) => categoryLabel.toLowerCase().includes('germinal')
    )
    const referencesOfType = (notificationType) =>
      listedNotifications({}, words, { notificationType }).map(
        ({ reference }) => reference
      )

    expect(referencesOfType('germinal-products')).toContain(
      germinalExample.reference
    )
    expect(referencesOfType('live-animals')).not.toContain(
      germinalExample.reference
    )
  })
})

describe('the notifications listed in the CHED reference format', () => {
  useFixedClock()

  const listedInChedFormat = (data) =>
    listedNotifications(data, dashboardPageWords(), {
      referenceFormat: CHED_REFERENCE_FORMAT
    }).map(({ reference }) => reference)

  it('lists only the visitor drafts in the CHED format, then the examples under their CHED references', () => {
    quietInfoLog()
    const data = sessionWithDraftNotifications(1)
    data.notificationReference = CHED_LIVE_ANIMALS_REFERENCE
    saveDraftNotification(contextWith({ data }))

    expect(listedInChedFormat(data)).toEqual([
      CHED_LIVE_ANIMALS_REFERENCE,
      ...exampleReferencesIn(CHED_REFERENCE_FORMAT)
    ])
  })

  it('gives each example the CHED sequence of its position and the type of its stored reference', () => {
    const [firstLiveAnimals, firstGerminal] = listedInChedFormat({})

    expect([firstLiveAnimals, firstGerminal]).toEqual([
      'GB.2026.7963913 - CHEDA',
      'GB.2026.7963914 - CHEDP'
    ])
  })
})

describe('the record of a listed notification', () => {
  useFixedClock()

  it('finds the visitor draft before an example of the same reference', () => {
    quietInfoLog()
    const [firstExample] = exampleReferences()
    const data = completeSession()
    data.notificationReference = firstExample
    saveDraftNotification(contextWith({ data }))

    expect(
      listedNotificationRecordOf(data, dashboardPageWords(), firstExample)
    ).toEqual({
      reference: firstExample,
      variant: 'draft',
      dateCreated: '17 December 2026',
      dateSubmitted: undefined,
      answers: data.draftNotifications[0].snapshot
    })
  })

  it('gives a submitted notification its submitted variant and its answers', () => {
    quietInfoLog()
    const data = sessionWithSubmittedNotifications(1)
    const [submitted] = data.submittedNotifications

    expect(
      listedNotificationRecordOf(data, dashboardPageWords(), 'GBN-TEST-1')
    ).toEqual({
      reference: 'GBN-TEST-1',
      variant: submitted.reviewVariant,
      dateCreated: undefined,
      dateSubmitted: '17 December 2026',
      answers: submitted.snapshot
    })
  })

  it('gives no record of an example that is being amended', () => {
    const words = dashboardPageWords()
    const amendExample = listedNotifications({}, words).find(
      ({ isAmend }) => isAmend
    )

    expect(listedNotificationOf({}, words, amendExample.reference)).toEqual(
      amendExample
    )
    expect(
      listedNotificationRecordOf({}, words, amendExample.reference)
    ).toBeUndefined()
  })
})

describe('the first notification listing', () => {
  useFixedClock()

  const firstNotificationListingOf = (data) =>
    listedNotifications(data, dashboardPageWords(), {
      listing: 'first-notification'
    })

  it('lists the two live animals examples that are submitted or need action, in their stored order, when the session has none', () => {
    expect(
      firstNotificationListingOf({}).map(({ reference }) => reference)
    ).toEqual(['GBN-AG-26-7K8M2P', 'GBN-AG-26-7K8M2U'])
  })

  it('lists the submitted notifications as they were stored, newest first, then the examples, and no draft', () => {
    quietInfoLog()
    const data = {
      ...sessionWithSubmittedNotifications(2),
      draftNotifications: sessionWithDraftNotifications(1).draftNotifications
    }

    const listed = firstNotificationListingOf(data)

    expect(listed.slice(0, 2)).toEqual(data.submittedNotifications)
    expect(listed.map(({ reference }) => reference)).toEqual([
      'GBN-TEST-2',
      'GBN-TEST-1',
      'GBN-AG-26-7K8M2P',
      'GBN-AG-26-7K8M2U'
    ])
  })

  it('leaves out every notification deleted in the session', () => {
    expect(
      firstNotificationListingOf({
        deletedNotificationReferences: ['GBN-AG-26-7K8M2P']
      }).map(({ reference }) => reference)
    ).toEqual(['GBN-AG-26-7K8M2U'])
  })
})

describe('the in progress listing', () => {
  useFixedClock()

  it('lists the submitted notifications as they were stored, then the examples of every type that are submitted or need action, in their stored order, and no draft', () => {
    quietInfoLog()
    const data = {
      ...sessionWithSubmittedNotifications(1),
      draftNotifications: sessionWithDraftNotifications(1).draftNotifications
    }

    const listed = listedNotifications(data, dashboardPageWords(), {
      listing: 'in-progress'
    })

    expect(listed[0]).toEqual(data.submittedNotifications[0])
    expect(listed.map(({ reference }) => reference)).toEqual([
      'GBN-TEST-1',
      'GBN-AG-26-7K8M2P',
      'GBN-GP-26-7K8M2Q',
      'GBN-AG-26-7K8M2U',
      'GBN-GP-26-7K8M2V'
    ])
  })
})

describe('the record of a submitted notification by its submitted id', () => {
  useFixedClock()

  it('gives its reference, the submitted variant and the answers it was submitted with', () => {
    quietInfoLog()
    const data = sessionWithSubmittedNotifications(2)
    const [, requested] = data.submittedNotifications

    expect(submittedRecordOf(data, requested.id)).toEqual({
      reference: 'GBN-TEST-1',
      variant: 'submitted',
      answers: requested.snapshot
    })
  })

  it('gives nothing for an id no submitted notification has', () => {
    quietInfoLog()

    expect(
      submittedRecordOf(sessionWithSubmittedNotifications(1), 'submitted-0')
    ).toBeUndefined()
  })
})

describe('the live animals dashboard of each journey with dashboards', () => {
  const tabReferencesOf = (journeyId, data, tab) => {
    const hooks = require(`../${journeyId}/hooks`)
    const model = {}
    hooks['live-animals'].get(
      journeyContext(journeyId).viewContextForPage('live-animals', {
        data,
        query: { tab }
      }),
      model
    )
    return model.notifications.map(({ reference }) => reference)
  }

  it.each([
    'import-notification',
    'cross-journey-dashboard',
    'sign-in-to-dashboard'
  ])(
    'lists on %s the draft its overview saved first under Draft and Amend, and its submitted notification first under Submitted',
    (journeyId) => {
      quietInfoLog()
      const journey = journeyContext(journeyId)
      const data = journey.sessionWithSubmittedNotifications(1)
      data.notificationReference = 'GBN-OWN-1'
      const hooks = require(`../${journeyId}/hooks`)

      hooks['notification-hub'].load(
        journey.contextForPage('notification-hub', { data })
      )

      expect(tabReferencesOf(journeyId, data, 'drafts')[0]).toBe('GBN-OWN-1')
      expect(tabReferencesOf(journeyId, data, '')[0]).toBe('GBN-TEST-1')
    }
  )
})
