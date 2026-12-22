import { describe, expect, it } from 'vitest'
import { journeyContext } from '../../../test-support/converted-journey-context'

const commodities = require('./commodities')
const { notificationHubPageOf } = require('./notification-hub')

const notificationHubPage = notificationHubPageOf({
  dashboardAddressOf: () => '/dashboard',
  asksForContactAddress: false
})

const overviewOf = (journeyId, data) => {
  const model = {}
  notificationHubPage.get(
    journeyContext(journeyId).contextForPage('notification-hub', { data }),
    model
  )
  return model
}

const germinalOnlySession = () => {
  const [species] = commodities.germinalCommodities()[0].species
  const data = {}
  commodities.chooseSpecies(data, [species.id])
  return {
    ...data,
    germinalQuantity: { [species.id]: '12' },
    germinalPackages: { [species.id]: '3' }
  }
}

describe('the commodities summary on the notification overview', () => {
  it('shows the quantity summary of a germinal products only notification, with its total units and packages', () => {
    const overview = overviewOf('import-notification', germinalOnlySession())

    expect(overview).toMatchObject({
      showsQuantitySummary: true,
      quantityTotal: '12',
      packagesTotal: '3'
    })
  })

  it('shows the animals summary of a live animals notification', () => {
    const session = journeyContext('import-notification').completeSession()

    const overview = overviewOf('import-notification', session)

    expect(overview).toMatchObject({
      showsQuantitySummary: false,
      animalsTotal: '2'
    })
  })

  it('shows the animals summary of a germinal products only notification when the page file has no quantity summary words', () => {
    const overview = overviewOf(
      'heroku-first-notification',
      germinalOnlySession()
    )

    expect(overview.showsQuantitySummary).toBe(false)
  })
})
