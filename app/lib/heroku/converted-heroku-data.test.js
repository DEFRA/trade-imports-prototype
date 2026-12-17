import fs from 'node:fs'
import path from 'node:path'
import { describe, expect, it } from 'vitest'

const {
  readHerokuOnlyData,
  dashboardNotificationExample
} = require('../converted-heroku/heroku-only-data')

const liftedData = (name) => require(`./lifted/data/${name}`)

const ASSETS = path.join(__dirname, '..', '..', 'assets')

describe('the committed Heroku-only data against the lifted data modules it was taken from', () => {
  it.each([
    'contact-addresses',
    'dashboard-notifications',
    'dashboard-notifications-testing3',
    'dashboard-templates',
    'dashboard-templates-germinal',
    'dashboard-templates-testing3'
  ])('holds exactly the values of the lifted %s', (name) => {
    expect(readHerokuOnlyData(name)).toEqual(liftedData(name))
  })

  it('holds the branch addresses the lifted address book lists, with their contact details', () => {
    const liftedBranches = liftedData('address-book').addresses.filter(
      ({ type }) => type === 'branch-address'
    )

    expect(
      liftedBranches.map(({ name, addressLines, country, details }) => ({
        name,
        addressLines,
        country,
        email: details.email,
        telephone: details.phone
      }))
    ).toEqual(
      readHerokuOnlyData('branch-addresses').map(
        ({ name, addressLines, country, email, telephone }) => ({
          name,
          addressLines,
          country,
          email,
          telephone
        })
      )
    )
  })

  it.each([
    ['a sheep and goat example', { commodities: '010410' }],
    ['a cattle example', {}],
    ['an action-required example', { reviewVariant: 'action-required' }],
    [
      'an example with the notification’s own reference, origin and dates',
      {
        reference: 'GBN-AG-26-TEST',
        origin: 'Spain',
        arrivalDate: '3 January 2027',
        documentDateOfIssue: '04/01/2027',
        commodities: '010420'
      }
    ]
  ])(
    'gives %s the session data the lifted builder gives',
    (_, notification) => {
      expect(dashboardNotificationExample(notification)).toEqual(
        liftedData(
          'dashboard-notification-snapshots'
        ).buildDashboardNotificationSnapshot(notification)
      )
    }
  )

  it('holds the common names file byte for byte as the lifted asset does', () => {
    expect(
      fs.readFileSync(
        path.join(ASSETS, 'converted-heroku', 'common-names-live.json')
      )
    ).toEqual(
      fs.readFileSync(path.join(ASSETS, 'data', 'common-names-live.json'))
    )
  })
})
