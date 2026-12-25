import { describe, expect, it } from 'vitest'
import { journeySession } from '../../../test-support/heroku-first-notification-context'
import {
  addressDesignsSession,
  journeyContext
} from '../../../test-support/converted-journey-context'

const { startNotification } = require('./start-notification')

const signInSession = journeyContext('sign-in-to-dashboard').journeySession

const answersOfAnEarlierNotification = {
  countryOfOrigin: 'France',
  commoditySelections: [{ commodityId: 'cattle' }],
  numberOfAnimals: { 'cattle-bison-bison': '2' },
  importReason: 'Internal market',
  transporterId: 'transporter-1',
  notificationReference: 'GBN-AG-26-ABC123'
}

const keptByStarting = {
  account: { email: 'a@example.com' },
  addressBookAddedAddresses: [{ name: 'A farm' }],
  draftNotifications: [{ reference: 'GBN-AG-26-DRAFT1' }],
  deletedNotificationReferences: ['GBN-AG-26-GONE01'],
  submittedNotifications: [{ reference: 'GBN-AG-26-SENT01' }],
  savedTemplates: [{ id: 'template-1' }],
  deletedTemplateIds: ['template-2']
}

const unlistedKeys = {
  signedInElsewhere: true,
  _entry: { type: 'live-animals' }
}

describe.each([
  ['the first notification journey', journeySession()],
  ['the sign-in to dashboard journey', signInSession()]
])('starting a notification in %s', (_name, sessionKeys) => {
  it('removes the listed answers of an earlier notification', () => {
    const data = { ...answersOfAnEarlierNotification }

    startNotification(data, { sessionKeys })

    expect(data).toEqual({
      notificationType: null,
      notificationStatus: 'Draft',
      startedFromCategoryDashboard: false
    })
  })

  it('keeps the signed-in state, the lists that outlive a notification and every key the journey does not list', () => {
    const data = {
      ...answersOfAnEarlierNotification,
      ...keptByStarting,
      ...unlistedKeys
    }

    startNotification(data, { sessionKeys })

    expect(data).toMatchObject({ ...keptByStarting, ...unlistedKeys })
    expect(data.countryOfOrigin).toBeUndefined()
  })

  it('starts the draft with the type and the dashboard mark it is given', () => {
    const data = {}

    startNotification(data, {
      sessionKeys,
      notificationType: 'germinal-products',
      startedFromCategoryDashboard: true
    })

    expect(data).toEqual({
      notificationType: 'germinal-products',
      notificationStatus: 'Draft',
      startedFromCategoryDashboard: true
    })
  })
})

describe('starting a notification in the journey that offers the address designs', () => {
  const importSession = journeyContext('import-notification').journeySession()

  it('keeps the address designs chosen and clears the types added by choice and the transporter type flow', () => {
    const data = addressDesignsSession({
      listDesign: 'combined',
      addressTypes: true,
      addressTypesAddedByChoice: { 'added-origin': ['consignor'] },
      transporterTypeFlow: true
    })

    startNotification(data, { sessionKeys: importSession })

    expect(data).toMatchObject({
      addressBookDesign: 'combined',
      addressTypesDesign: true
    })
    expect(data.addressTypesAddedByChoice).toBeUndefined()
    expect(data.transporterTypeFlow).toBeUndefined()
  })
})
