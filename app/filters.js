const govukPrototypeKit = require('govuk-prototype-kit')
const { snapshotFilters } = require('./lib/snapshot-journeys/snapshot-data')

const addFilter = govukPrototypeKit.views.addFilter

Object.entries(snapshotFilters).forEach(([name, filter]) =>
  addFilter(name, filter)
)
