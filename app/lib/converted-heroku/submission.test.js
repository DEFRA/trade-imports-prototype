import { afterEach, describe, expect, it, vi } from 'vitest'
import {
  journeyContext,
  quietSubmissionLog
} from '../../../test-support/converted-journey-context'

const commodities = require('./commodities')
const { submitNotification } = require('./submission')

const { contextWith, pageWordsOf } = journeyContext('sign-in-to-dashboard')

afterEach(() => {
  vi.restoreAllMocks()
})

describe('submitting a notification', () => {
  it('records a germinal products only notification with the germinal category, quantity label and package count', () => {
    quietSubmissionLog()
    const data = { notificationReference: 'GBN-TEST-1' }
    const [commodity] = commodities.germinalCommodities()
    const [species] = commodity.species
    commodities.chooseSpecies(data, [species.id], {
      identificationByFieldSet: true
    })
    data.numberOfPackages = { [species.id]: '24' }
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
})
