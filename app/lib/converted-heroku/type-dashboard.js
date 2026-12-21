const { readHerokuOnlyData } = require('./heroku-only-data')
const { addressOfPage } = require('./journey-pages')
const { queryValueOf } = require('./posted-values')
const { filled } = require('./filled-text')
const { listedExamples } = require('./notification-examples')
const { notificationCardOf } = require('./notification-cards')
const {
  notificationsNeedingAction,
  notificationsWithStatusChange,
  pageOfNotifications
} = require('./notification-lists')
const { addressWithQuery, linkAddressOf } = require('./page-links')

const TABS = [
  { id: 'in-progress', variants: ['submitted', 'action-required'] },
  { id: 'drafts', variants: ['draft'] },
  { id: 'past', variants: ['submission-complete'] }
]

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

function consumeDeletedNotificationReference(data) {
  const deletedReference = data.deletedNotificationReference
  delete data.deletedNotificationReference
  return deletedReference
}

function listingOf({ query }, typeNotifications) {
  const statusFilters = ['draft', 'amend', 'submitted', 'past']
  const requestedTab = queryValueOf(query, 'tab')
  const activeTab = TABS.some(({ id }) => id === requestedTab)
    ? requestedTab
    : 'in-progress'
  const requestedStatus = queryValueOf(query, 'status')
  const statusFilter = statusFilters.includes(requestedStatus)
    ? requestedStatus
    : ''
  const needsAction = queryValueOf(query, 'needsAction') === '1'
  const filtersActive = Boolean(statusFilter || needsAction)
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
      ? typeNotifications.filter((notification) =>
          matchesStatusFilter(notification, { statusFilter, needsAction })
        )
      : typeNotifications.filter(inTab(activeTab)),
    tabCounts: Object.fromEntries(
      TABS.map(({ id }) => [id, typeNotifications.filter(inTab(id)).length])
    )
  }
}

function typeDashboardGet(ctx, model, typeNotifications) {
  const { query, journey, page, data } = ctx
  const words = page.content.text.dashboard
  const notificationTypeName = page.content.text.notificationTypeNames[page.id]
  const address = addressOfPage(journey, page.id)
  const listing = listingOf(ctx, typeNotifications)
  const sort = queryValueOf(query, 'sort')
  const search = queryValueOf(query, 'search')
  const dateRange = queryValueOf(query, 'dateRange')
  const startDate = queryValueOf(query, 'startDate')
  const endDate = queryValueOf(query, 'endDate')
  const tab = listing.activeTab === 'in-progress' ? '' : listing.activeTab
  const section = listing.filtersActive
    ? words.sections.filtered
    : words.sections[listing.activeTab]
  const deletedReference = consumeDeletedNotificationReference(data)
  const { shown, currentPage, pagination } = pageOfNotifications(
    listing.notifications,
    {
      query,
      words,
      address,
      keptQuery: {
        tab,
        search,
        sort,
        status: listing.statusFilter,
        needsAction: listing.needsAction ? '1' : '',
        dateRange,
        startDate,
        endDate
      }
    }
  )
  Object.assign(model, {
    dashboardPageHeading: notificationTypeName,
    useTemplateHref: linkAddressOf(ctx, words.useTemplate),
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
    clearFiltersHref: addressWithQuery(address, { tab, search, sort }),
    notifications: shown.map((notification) =>
      notificationCardOf(ctx, notification, words)
    ),
    currentPage,
    pagination
  })
}

function summaryOf(ctx, typeNotifications) {
  const { summary } = ctx.page.content.text.dashboard
  const withNotificationType = { query: { category: ctx.page.id } }
  return {
    actionNeededCount: notificationsNeedingAction(typeNotifications).length,
    statusUpdatedCount: notificationsWithStatusChange(typeNotifications).length,
    actionNeededHref: linkAddressOf(
      ctx,
      summary.actionNeeded.link,
      withNotificationType
    ),
    statusUpdatedHref: linkAddressOf(
      ctx,
      summary.statusUpdated.link,
      withNotificationType
    )
  }
}

/**
 * A type dashboard page's hooks: the notifications of the type the page id
 * names, in tabs, filtered, sorted, searched and paged as the query asks.
 * @param {object} [options]
 * @param {boolean} [options.showsSummary=false] - adds the counts of the type's notifications that need action and that changed status, with the page's links to each list
 * @param {boolean} [options.showsBackLink=false] - adds a back link to the page's Back link
 */
const typeDashboardPageOf = ({
  showsSummary = false,
  showsBackLink = false
} = {}) => ({
  get(ctx, model) {
    const pageWords = ctx.page.content.text
    const typeNotifications = listedExamples(
      ctx.data,
      pageWords.dashboard,
      pageWords.notificationTypeNames[ctx.page.id]
    )
    typeDashboardGet(ctx, model, typeNotifications)
    if (showsSummary) {
      model.summary = summaryOf(ctx, typeNotifications)
    }
    if (showsBackLink) {
      model.backLink = linkAddressOf(ctx, pageWords.dashboard.back)
    }
  }
})

module.exports = { typeDashboardPageOf }
