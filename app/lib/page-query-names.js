const {
  PAGE_QUERY_NAMES: SHARED_PAGE_QUERY_NAMES
} = require('./converted-heroku/page-subject')
const { TEMPLATE_QUERY_NAME } = require('./sign-in-to-dashboard/templates')

const PAGE_QUERY_NAMES = [...SHARED_PAGE_QUERY_NAMES, TEMPLATE_QUERY_NAME]

module.exports = { PAGE_QUERY_NAMES }
