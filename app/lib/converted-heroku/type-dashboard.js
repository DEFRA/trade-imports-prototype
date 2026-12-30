const { readHerokuOnlyData } = require('./heroku-only-data')
const { addressOfPage } = require('./journey-pages')
const { queryValueOf } = require('./posted-values')
const { filled } = require('./filled-text')
const { listedNotifications } = require('./dashboard-notifications')
const {
  notificationCardOf,
  typeDashboardStatusOf
} = require('./notification-cards')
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

function countSentenceOf(total, { none, one, many }, values = {}) {
  if (total === 0) {
    return filled(none, values)
  }
  return total === 1
    ? filled(one, values)
    : filled(many, { ...values, count: total })
}

const filterMatchesTextOf = (total, words) =>
  countSentenceOf(total, {
    none: words.noMatches,
    one: words.oneMatch,
    many: words.manyMatches
  })

function consumeDeletedNotificationReference(data) {
  const deletedReference = data.deletedNotificationReference
  delete data.deletedNotificationReference
  return deletedReference
}

const inTab =
  (tab) =>
  ({ reviewVariant }) =>
    TABS.find(({ id }) => id === tab).variants.includes(reviewVariant)

const searchableTextOf = (notification, words) =>
  [
    notification.reference,
    notification.commodityLabel,
    notification.commodities,
    notification.categoryLabel,
    notification.consignee,
    notification.consignor,
    notification.origin,
    typeDashboardStatusOf(notification, words).text
  ]
    .flat()
    .filter(Boolean)
    .join(' ')
    .toLowerCase()

function matchesDashboardSearch(notification, search, words) {
  const searchableText = searchableTextOf(notification, words)
  return search
    .toLowerCase()
    .split(/\s+/)
    .every((word) => searchableText.includes(word))
}

function listingOf({ query }, typeNotifications, { activeSearch, words }) {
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
  const matching = activeSearch
    ? typeNotifications.filter((notification) =>
        matchesDashboardSearch(notification, activeSearch, words)
      )
    : typeNotifications
  const searchedAcrossTabs = TABS.flatMap(({ id }) =>
    matching.filter(inTab(id))
  )
  const acrossTabs = activeSearch ? searchedAcrossTabs : matching
  return {
    activeTab,
    statusFilter,
    needsAction,
    filtersActive,
    notifications:
      activeSearch || filtersActive
        ? acrossTabs.filter((notification) =>
            matchesStatusFilter(notification, { statusFilter, needsAction })
          )
        : matching.filter(inTab(activeTab)),
    tabCounts: Object.fromEntries(
      TABS.map(({ id }) => [id, matching.filter(inTab(id)).length])
    )
  }
}

const searchResultsTextOf = (total, search, words) =>
  countSentenceOf(
    total,
    {
      none: words.search.noResults,
      one: words.search.oneResult,
      many: words.search.manyResults
    },
    { search }
  )

const searchStateOf = ({ activeSearch, total, address, keptQuery }, words) => ({
  clearHref: addressWithQuery(address, keptQuery),
  resultsText: activeSearch
    ? searchResultsTextOf(total, activeSearch, words)
    : null
})

const sectionOf = (words, { activeSearch, listing }) => {
  if (activeSearch) {
    return words.sections.searched
  }
  return listing.filtersActive
    ? words.sections.filtered
    : words.sections[listing.activeTab]
}

const dashboardHeadingOf = ({ page }) =>
  page.content.text.dashboard.typeHeadings?.[page.id] ??
  page.content.text.notificationTypeNames[page.id]

const typeDashboardIdsOf = ({ journey, page }) =>
  Object.keys(page.content.text.notificationTypeNames).filter((pageId) =>
    journey.byId.has(pageId)
  )

const notificationsHeadingOf = ({ page }) => {
  const { notificationTypeNames, dashboard } = page.content.text
  return Object.values(notificationTypeNames).includes(dashboard.notifications)
    ? notificationTypeNames[page.id]
    : dashboard.notifications
}

function typeDashboardGet(
  ctx,
  model,
  typeNotifications,
  { searches, showsCategoryCaption }
) {
  const { query, journey, page, data } = ctx
  const words = page.content.text.dashboard
  const address = addressOfPage(journey, page.id)
  const search = queryValueOf(query, 'search')
  const activeSearch = searches ? search : ''
  const listing = listingOf(ctx, typeNotifications, { activeSearch, words })
  const sort = queryValueOf(query, 'sort')
  const dateRange = queryValueOf(query, 'dateRange')
  const startDate = queryValueOf(query, 'startDate')
  const endDate = queryValueOf(query, 'endDate')
  const tab = listing.activeTab === 'in-progress' ? '' : listing.activeTab
  const section = sectionOf(words, { activeSearch, listing })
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
    dashboardPageHeading: dashboardHeadingOf(ctx),
    notificationsHeading: notificationsHeadingOf(ctx),
    typeDashboardPaths: typeDashboardIdsOf(ctx).map((pageId) =>
      addressOfPage(journey, pageId)
    ),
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
      notificationCardOf(ctx, notification, words, { showsCategoryCaption })
    ),
    currentPage,
    pagination
  })
  if (searches) {
    model.searchState = searchStateOf(
      {
        activeSearch,
        total: listing.notifications.length,
        address,
        keptQuery: { tab, sort }
      },
      words
    )
  }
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
 * names, in tabs, filtered, sorted and paged as the query asks, under the
 * dashboard words' heading for that type, else the type's name.
 * @param {object} [options]
 * @param {boolean} [options.showsSummary=false] - adds the counts of the type's notifications that need action and that changed status, with the page's links to each list
 * @param {boolean} [options.showsBackLink=false] - adds a back link to the page's Back link
 * @param {boolean} [options.searches=false] - lists only the notifications matching every word of the query's search, across every tab, and adds the search state: its results sentence and its Clear search address
 * @param {boolean} [options.showsCategoryCaption=false] - gives each card its category as a caption
 * @param {object} [options.referenceFormat] - lists in this format, a format draft-reference exports, as listedNotifications does
 */
const typeDashboardPageOf = ({
  showsSummary = false,
  showsBackLink = false,
  searches = false,
  showsCategoryCaption = false,
  referenceFormat
} = {}) => ({
  get(ctx, model) {
    const pageWords = ctx.page.content.text
    const typeNotifications = listedNotifications(ctx.data, pageWords, {
      notificationType: ctx.page.id,
      referenceFormat
    })
    typeDashboardGet(ctx, model, typeNotifications, {
      searches,
      showsCategoryCaption
    })
    if (showsSummary) {
      model.summary = summaryOf(ctx, typeNotifications)
    }
    if (showsBackLink) {
      model.backLink = linkAddressOf(ctx, pageWords.dashboard.back)
    }
  }
})

module.exports = { typeDashboardPageOf }
