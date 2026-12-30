const {
  SUBMITTED_QUERY_NAME,
  listedNotifications
} = require('./dashboard-notifications')
const { readHerokuOnlyData } = require('./heroku-only-data')
const {
  pageOfNotifications,
  resultsTextOf,
  sortItemsOf
} = require('./notification-lists')
const { addressWithQuery } = require('./page-links')
const { filled } = require('./filled-text')
const { addressOfPage } = require('./journey-pages')
const { queryValueOf } = require('./posted-values')

const viewHrefOf = (notification, reviewAddress) => {
  if (!notification.id) {
    console.warn('Notification has no id, its View link goes nowhere', {
      reference: notification.reference
    })
    return '#'
  }
  return addressWithQuery(reviewAddress, {
    [SUBMITTED_QUERY_NAME]: notification.id
  })
}

const ipaffsTagClassOf = (statusText) =>
  statusText?.toLowerCase() === 'submitted'
    ? 'app-ipaffs-tag--submitted'
    : 'app-ipaffs-tag--draft'

function ipaffsPartiesOf(notification, position) {
  const { consignees, consignors } = readHerokuOnlyData(
    'ipaffs-dashboard-parties'
  )
  return {
    consignee:
      notification.consignee || consignees[position % consignees.length],
    consignor:
      notification.consignor || consignors[position % consignors.length]
  }
}

/**
 * The hooks of the first notification design's dashboard: the page of the
 * notifications its form's listing gives that the query asks for, each with
 * a View link that opens the journey's review of it, with the results text,
 * the pagination and the sort items.
 * @param {object} [options]
 * @param {'designed'|'ipaffs'} [options.form] the dashboard's form: 'designed' (the default) lists the first notification listing with the designed dashboard's rows and sort options; 'ipaffs' lists the in progress listing, gives each row its consignee and consignor, the notification's own, else the Heroku-only fixed names by its position in the listing, and its IPAFFS tag class for its status text, and offers the page file's `sortOptions`
 * @returns {object} the dashboard page's hooks
 */
const firstNotificationDashboardPageOf = ({ form = 'designed' } = {}) => {
  const dashboardForms = {
    designed: {
      listing: 'first-notification',
      rowOf: (notification, { words }) => ({
        ...notification,
        label: filled(words.card.label, { reference: notification.reference })
      }),
      sortItemsOf: (sortValue) => sortItemsOf(sortValue)
    },
    ipaffs: {
      listing: 'in-progress',
      rowOf: (notification, { words, position }) => ({
        ...notification,
        ...ipaffsPartiesOf(notification, position),
        label: filled(words.row.label, { reference: notification.reference }),
        statusTagClass: ipaffsTagClassOf(notification.statusText)
      }),
      sortItemsOf: (sortValue, words) =>
        sortItemsOf(sortValue, words.sortOptions)
    }
  }
  const dashboardForm = dashboardForms[form]
  return {
    get(ctx, model) {
      const { data, journey, page, query } = ctx
      const words = page.content.text
      const reviewAddress = addressOfPage(journey, 'review-notification')
      const rows = listedNotifications(data, words, {
        listing: dashboardForm.listing
      }).map((notification, position) =>
        dashboardForm.rowOf(notification, { words, position })
      )
      const { shown, start, currentPage, pagination } = pageOfNotifications(
        rows,
        {
          query,
          words: words.pagination,
          address: page.path,
          keptQuery: {}
        }
      )
      Object.assign(model, {
        notifications: shown.map((row) => ({
          ...row,
          viewHref: viewHrefOf(row, reviewAddress)
        })),
        resultsText: resultsTextOf(
          { start, shownCount: shown.length, total: rows.length },
          words
        ),
        currentPage,
        pagination,
        sortItems: dashboardForm.sortItemsOf(queryValueOf(query, 'sort'), words)
      })
    }
  }
}

module.exports = { firstNotificationDashboardPageOf }
