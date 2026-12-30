import { afterEach, describe, expect, it } from 'vitest'
const {
  snapshotsDirOf,
  trackTempDirs,
  writeTakenSnapshots
} = require('../../../test-support/content-folder')
const {
  addressBookRecord,
  commercialTransporter
} = require('../../../test-support/snapshot-list-fixtures')
const {
  readHerokuOnlyData,
  dashboardNotificationExample
} = require('./heroku-only-data')

const { tempDir, removeAll } = trackTempDirs()

const snapshotWithEveryRole = () => {
  const prototypeRoot = tempDir('prototype')
  writeTakenSnapshots(prototypeRoot, {
    journeyId: 'live-animals',
    set: 'live-animals',
    takenAt: '2026-12-16T10:00:00.000Z',
    lists: {
      'address-book': [
        addressBookRecord('origin', ['PLACE_OF_ORIGIN']),
        addressBookRecord('consignor', ['CONSIGNOR']),
        addressBookRecord('consignee', ['CONSIGNEE']),
        addressBookRecord('importer', ['IMPORTER']),
        addressBookRecord('destination', ['PLACE_OF_DESTINATION']),
        addressBookRecord('second-consignor', ['CONSIGNOR'])
      ],
      transporters: [
        { ...commercialTransporter, id: 'new', status: 'New' },
        commercialTransporter
      ],
      'ports-of-entry': [
        { code: 'GB SEA', name: 'A Seaport', type: 'seaport' },
        { code: 'GB AIR', name: 'An Airport', type: 'airport' }
      ]
    }
  })
  return { snapshotsDir: snapshotsDirOf(prototypeRoot) }
}

afterEach(removeAll)

describe('#readHerokuOnlyData', () => {
  it.each([
    ['contact-addresses', 3],
    ['branch-addresses', 3],
    ['dashboard-templates', 1],
    ['dashboard-templates-germinal', 1],
    ['dashboard-templates-testing3', 1]
  ])('reads %s as a list of plain records', (name, minimum) => {
    const list = readHerokuOnlyData(name)

    expect(list.length).toBeGreaterThanOrEqual(minimum)
    expect(list.every((entry) => typeof entry === 'object')).toBe(true)
  })

  it('reads the dashboard notifications with their page size, rows and sort options', () => {
    expect(readHerokuOnlyData('dashboard-notifications')).toMatchObject({
      pageSize: 8,
      notifications: expect.arrayContaining([
        expect.objectContaining({ reference: 'GBN-AG-26-7K8M2P' })
      ]),
      sortItems: expect.arrayContaining([
        { value: 'newest', text: 'Newest first' }
      ])
    })
  })

  it('refuses a name no committed file has', () => {
    expect(() => readHerokuOnlyData('not-committed')).toThrow(/not-committed/)
  })
})

describe('#dashboardNotificationExample', () => {
  it('gives each role the first snapshot record carrying it, the first approved transporter and the first snapshot airport', () => {
    const example = dashboardNotificationExample({}, snapshotWithEveryRole())

    expect(example).toMatchObject({
      placeOfOriginAddressId: 'origin',
      consignorAddressId: 'consignor',
      consigneeAddressId: 'consignee',
      importerAddressId: 'importer',
      placeOfDestinationAddressId: 'destination',
      transporterId: 'c-1',
      portOfEntry: 'An Airport'
    })
    expect(example.consignorAddress).toEqual({
      name: 'CONSIGNOR',
      addressLines: ['1 Road', 'Town', 'AB1 2CD'],
      country: 'France'
    })
  })

  it('takes the reference, origin, arrival date and document date from the notification, and the variant’s own when it gives none', () => {
    const options = snapshotWithEveryRole()

    const given = dashboardNotificationExample(
      {
        reference: 'REF-1',
        origin: 'Spain',
        arrivalDate: '1 May 2026',
        documentDateOfIssue: '02/05/2026'
      },
      options
    )
    const defaulted = dashboardNotificationExample({}, options)

    expect([
      given.notificationReference,
      given.countryOfOrigin,
      given.arrivalDateAtPort,
      given.uploadedDocuments[0].dateOfIssue
    ]).toEqual(['REF-1', 'Spain', '1 May 2026', '02/05/2026'])
    expect([
      defaulted.notificationReference,
      defaulted.countryOfOrigin,
      defaulted.arrivalDateAtPort,
      defaulted.uploadedDocuments[0].dateOfIssue
    ]).toEqual(['GBN-AG-26-7K8M2P', 'France', '8 March 2026', '01/03/2026'])
  })

  it('picks the sheep and goat example for sheep or goat commodity codes and the action-required example for that review variant', () => {
    const options = snapshotWithEveryRole()

    expect(
      dashboardNotificationExample({ commodities: '010420' }, options)
        .commodityId
    ).toBe('sheep')
    expect(
      dashboardNotificationExample(
        { reviewVariant: 'action-required' },
        options
      ).uploadedDocuments
    ).toEqual([])
    expect(dashboardNotificationExample({}, options).commodityId).toBe('cattle')
  })
})
