const {
  PAGE_QUERY_NAMES: FIRST_NOTIFICATION_QUERY_NAMES
} = require('./heroku-first-notification/page-subject')
const { TEMPLATE_QUERY_NAME } = require('./sign-in-to-dashboard/templates')
const {
  REFERENCE_QUERY_NAME
} = require('./sign-in-to-dashboard/notification-actions')

const PAGE_QUERY_NAMES = [
  ...FIRST_NOTIFICATION_QUERY_NAMES,
  TEMPLATE_QUERY_NAME,
  REFERENCE_QUERY_NAME
]

module.exports = { PAGE_QUERY_NAMES }
