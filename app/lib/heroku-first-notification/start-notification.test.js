import { describe, expect, it } from 'vitest'

const { startNotification } = require('./start-notification')

const answersOfAnEarlierNotification = {
  countryOfOrigin: 'France',
  regionOfOriginCode: 'FR-A1',
  commoditySelections: [{ commodityId: 'cattle' }],
  numberOfAnimals: { 'cattle-bison-bison': '2' },
  importReason: 'Internal market',
  internalMarketPurpose: 'Breeding',
  notificationReference: 'GBN-AG-26-ABC123'
}

const keptByStarting = {
  addressBookAddedAddresses: [{ name: 'A farm' }],
  draftNotifications: [{ reference: 'GBN-AG-26-DRAFT1' }],
  deletedNotificationReferences: ['GBN-AG-26-GONE01'],
  submittedNotifications: [{ reference: 'GBN-AG-26-SENT01' }],
  savedTemplates: [{ id: 'template-1' }],
  deletedTemplateIds: ['template-2'],
  _entry: { type: 'live-animals' }
}

describe('starting a notification', () => {
  it('removes the answers of an earlier notification, to these pages and to later ones', () => {
    const data = { ...answersOfAnEarlierNotification }

    startNotification(data)

    expect(data).toEqual({
      notificationType: null,
      notificationStatus: 'Draft',
      startedFromCategoryDashboard: false
    })
  })

  it('keeps the address book additions, drafts, deleted references, submitted notifications, templates and version markers', () => {
    const data = { ...answersOfAnEarlierNotification, ...keptByStarting }

    startNotification(data)

    expect(data).toMatchObject(keptByStarting)
    expect(data.countryOfOrigin).toBeUndefined()
  })

  it('drops an empty list instead of keeping it', () => {
    const data = { draftNotifications: [], savedTemplates: [] }

    startNotification(data)

    expect(Object.keys(data).sort()).toEqual([
      'notificationStatus',
      'notificationType',
      'startedFromCategoryDashboard'
    ])
  })
})
