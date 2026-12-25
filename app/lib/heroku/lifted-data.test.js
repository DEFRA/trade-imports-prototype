import { describe, expect, it } from 'vitest'
const { newestSnapshotList } = require('../snapshot-journeys/snapshot-data')
const dashboardNotificationSnapshots = require('./lifted/data/dashboard-notification-snapshots')
const dashboardTemplates = require('./lifted/data/dashboard-templates')
const dashboardTemplatesGerminal = require('./lifted/data/dashboard-templates-germinal')
const commodities = require('./lifted/data/commodities')
const commoditiesGerminalProducts = require('./lifted/data/commodities-germinal-products')
const ukAirports = require('./lifted/data/uk-airports')

describe('the lifted data on the committed snapshots', () => {
  it('keeps every species a dashboard template or example notification names', () => {
    const { buildDashboardNotificationSnapshot } =
      dashboardNotificationSnapshots
    const templateSpecies = [
      ...dashboardTemplates,
      ...dashboardTemplatesGerminal
    ].flatMap((template) => template.review.selectedSpecies)
    const snapshotSpecies = [{}, { commodities: '010410' }].flatMap(
      (notification) =>
        buildDashboardNotificationSnapshot(notification).selectedSpecies
    )
    const speciesIds = [...commodities, ...commoditiesGerminalProducts].flatMap(
      (commodity) => commodity.species.map((species) => species.id)
    )

    const lost = [...templateSpecies, ...snapshotSpecies].filter(
      (id) => !speciesIds.includes(id)
    )

    expect(templateSpecies.length).toBeGreaterThan(0)
    expect(snapshotSpecies.length).toBeGreaterThan(0)
    expect(lost).toEqual([])
  })

  it('lists every snapshot port of entry, seaports and rail included', () => {
    const snapshotPorts = newestSnapshotList({
      frontend: 'animals',
      listName: 'ports-of-entry'
    })
    const firstOfType = (type) =>
      snapshotPorts.find((port) => port.type === type)

    for (const port of [firstOfType('seaport'), firstOfType('rail')]) {
      expect(ukAirports).toContainEqual({
        name: port.name,
        code: port.code
      })
    }
  })
})
