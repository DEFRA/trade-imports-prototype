import { afterEach, describe, expect, it, vi } from 'vitest'
import {
  germinalPackagesSession,
  journeyContext,
  quietInfoLog
} from '../../../test-support/converted-journey-context'

const { submitNotification } = require('./submission')

const { contextWith, pageWordsOf, completeSession } = journeyContext(
  'sign-in-to-dashboard'
)

afterEach(() => {
  vi.restoreAllMocks()
})

describe('submitting a notification', () => {
  it('records a germinal products only notification with the germinal category, quantity label and package count', () => {
    quietInfoLog()
    const data = germinalPackagesSession('GBN-TEST-1', '24')
    const words = pageWordsOf('declaration')

    submitNotification(contextWith({ data }), words, {
      now: new Date(2026, 11, 17, 10)
    })

    expect(data.submittedNotifications[0]).toMatchObject({
      categoryLabel: words.record.categoryGerminal,
      quantityLabel: words.record.quantityLabelGerminal,
      quantityValue: '24'
    })
  })

  it('records a notification with an uploaded health certificate and complete identification as submitted', () => {
    quietInfoLog()
    const data = {
      ...completeSession(),
      notificationReference: 'GBN-TEST-2',
      uploadedDocuments: [{ id: 'doc-1', documentType: 'health-certificate' }]
    }
    const words = pageWordsOf('declaration')

    submitNotification(contextWith({ data }), words, {
      now: new Date(2026, 11, 17, 10)
    })

    expect(data.submittedNotifications[0]).toMatchObject({
      statusText: words.record.statusSubmitted,
      reviewVariant: 'submitted'
    })
  })
})
