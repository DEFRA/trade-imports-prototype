const govukPrototypeKit = require('govuk-prototype-kit')
const { snapshotFilters } = require('./lib/snapshot-journeys/snapshot-data')
const {
  notificationStatusOf
} = require('./lib/converted-heroku/notification-mode')

const addFilter = govukPrototypeKit.views.addFilter

Object.entries(snapshotFilters).forEach(([name, filter]) =>
  addFilter(name, filter)
)

addFilter('notificationStatusOf', notificationStatusOf)
