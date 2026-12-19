const { readHerokuOnlyData } = require('../converted-heroku/heroku-only-data')
const {
  addressOfPage,
  wordsOfPage
} = require('../converted-heroku/journey-pages')
const { trimmed } = require('../converted-heroku/posted-values')
const { filled } = require('../converted-heroku/filled-text')
const { listedExamples } = require('./notification-examples')
const { notificationCardOf } = require('./notification-cards')
const {
  addressWithQuery,
  linkAddressOf
} = require('../converted-heroku/page-links')

const TABS = [
  { id: 'in-progress', variants: ['submitted', 'action-required'] },
  { id: 'drafts', variants: ['draft'] },
  { id: 'past', variants: ['submission-complete'] }
]
const STATUS_FILTERS = ['draft', 'amend', 'submitted', 'past']

const queryValueOf = (query, name) => trimmed(query[name])

const matchesStatusFilter = (notification, { statusFilter, needsAction }) => {
  if (needsAction && notification.reviewVariant !== 'action-required') {
    return false
  }
  switch (statusFilter) {
    case 'draft':
      return notification.reviewVariant === 'draft' && !notification.isAmend
    case 'amend':
      return notification.reviewVariant === 'draft' && notification.isAmend
    case 'submitted':
      return ['submitted', 'action-required'].includes(
        notification.reviewVariant
      )
    case 'past':
      return notification.reviewVariant === 'submission-complete'
    default:
      return true
  }
}

const selectItems = (items, selectedValue) =>
  items.map((item) => ({ ...item, selected: item.value === selectedValue }))

function filterMatchesTextOf(total, words) {
  if (total === 0) {
    return words.noMatches
  }
  return total === 1
    ? words.oneMatch
    : filled(words.manyMatches, { count: total })
}

function moreServiceUpdatesTextOf(res, words) {
  const count = res.locals.moreServiceUpdatesCount
  if (!count) {
    return words.serviceUpdate.viewAll
  }
  return filled(
    count === 1 ? words.serviceUpdate.moreOne : words.serviceUpdate.moreMany,
    { count }
  )
}

function listingOf(ctx, categoryName, words) {
  const { query, data } = ctx
  const requestedTab = queryValueOf(query, 'tab')
  const activeTab = TABS.some(({ id }) => id === requestedTab)
    ? requestedTab
    : 'in-progress'
  const requestedStatus = queryValueOf(query, 'status')
  const statusFilter = STATUS_FILTERS.includes(requestedStatus)
    ? requestedStatus
    : ''
  const needsAction = queryValueOf(query, 'needsAction') === '1'
  const filtersActive = Boolean(statusFilter || needsAction)
  const categoryNotifications = listedExamples(data, words, categoryName)
  const inTab =
    (tab) =>
    ({ reviewVariant }) =>
      TABS.find(({ id }) => id === tab).variants.includes(reviewVariant)
  return {
    activeTab,
    statusFilter,
    needsAction,
    filtersActive,
    notifications: filtersActive
      ? categoryNotifications.filter((notification) =>
          matchesStatusFilter(notification, { statusFilter, needsAction })
        )
      : categoryNotifications.filter(inTab(activeTab)),
    tabCounts: Object.fromEntries(
      TABS.map(({ id }) => [id, categoryNotifications.filter(inTab(id)).length])
    )
  }
}

function serviceUpdateModelOf(ctx, words) {
  const { serviceUpdate } = ctx.res.locals
  return {
    serviceUpdate,
    moreServiceUpdatesText: moreServiceUpdatesTextOf(ctx.res, words),
    markServiceUpdateReadHref: serviceUpdate
      ? linkAddressOf(ctx, words.serviceUpdate.markAsRead, {
          query: { id: serviceUpdate.id }
        })
      : null,
    serviceUpdatesHref: linkAddressOf(ctx, words.serviceUpdate.viewAll)
  }
}

function typeDashboardGet(ctx, model) {
  const { query, journey, page } = ctx
  const words = page.content.text.dashboard
  const categoryName = wordsOfPage(journey, 'choose').types[page.id]
    .dashboardName
  const address = addressOfPage(journey, page.id)
  const listing = listingOf(ctx, categoryName, words)
  const sort = queryValueOf(query, 'sort')
  const search = queryValueOf(query, 'search')
  const dateRange = queryValueOf(query, 'dateRange')
  const startDate = queryValueOf(query, 'startDate')
  const endDate = queryValueOf(query, 'endDate')
  const section = listing.filtersActive
    ? words.sections.filtered
    : words.sections[listing.activeTab]
  const deletedReference = ctx.data.deletedNotificationReference
  ctx.data.deletedNotificationReference = null
  Object.assign(model, serviceUpdateModelOf(ctx, words), {
    dashboardPageHeading: categoryName,
    changeImportTypeHref: addressOfPage(journey, 'choose'),
    useTemplateHref: addressOfPage(journey, 'templates'),
    createNotificationHref: linkAddressOf(ctx, words.createNew, {
      query: { category: page.id }
    }),
    successMessage: deletedReference
      ? filled(words.deleted, { reference: deletedReference })
      : null,
    dashboardListPath: address,
    search,
    startDate,
    endDate,
    needsActionFilter: listing.needsAction,
    filtersActive: listing.filtersActive,
    filterMatchesText: filterMatchesTextOf(listing.notifications.length, words),
    additionalFiltersOpen: Boolean(
      dateRange || startDate || endDate || listing.filtersActive
    ),
    statusFilterItems: selectItems(
      words.statusFilterItems,
      listing.statusFilter
    ),
    dateRangeItems: words.dateRangeItems.map((item) => ({
      ...item,
      checked: item.value === dateRange
    })),
    sortItems: selectItems(
      readHerokuOnlyData('dashboard-notifications').sortItems,
      sort
    ),
    activeTab: listing.activeTab,
    tabItems: TABS.map(({ id }) => ({
      id,
      text: words.tabs[id],
      count: listing.tabCounts[id],
      href: addressWithQuery(address, { tab: id === 'in-progress' ? '' : id })
    })),
    notificationSectionHeading: section.heading,
    notificationSectionDescription: section.description,
    clearFiltersHref: addressWithQuery(address, {
      tab: listing.activeTab === 'in-progress' ? '' : listing.activeTab,
      search,
      sort
    }),
    notifications: listing.notifications.map((notification) =>
      notificationCardOf(ctx, notification, words)
    )
  })
}

const typeDashboardPage = { get: typeDashboardGet }

module.exports = { typeDashboardPage }
