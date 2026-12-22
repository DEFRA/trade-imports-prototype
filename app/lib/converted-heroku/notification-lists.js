const { readHerokuOnlyData } = require('./heroku-only-data')
const { addressOfPage } = require('./journey-pages')
const { queryValueOf } = require('./posted-values')
const { filled } = require('./filled-text')
const { listedNotifications } = require('./dashboard-notifications')
const { crossTypeNotificationCardOf } = require('./notification-cards')
const { isNotificationType } = require('./notification-types')
const { addressWithQuery, linkAddressOf } = require('./page-links')

const PLACEHOLDER_ADDRESS = '#'

const notificationTypeOf = ({ query }) => {
  const requested = queryValueOf(query, 'category')
  return isNotificationType(requested) ? requested : ''
}

const notificationsOf = (ctx, notificationType) =>
  listedNotifications(ctx.data, ctx.page.content.text, notificationType)

const backLinkOf = (ctx, notificationType) =>
  notificationType
    ? addressOfPage(ctx.journey, notificationType)
    : linkAddressOf(ctx, ctx.page.content.text.dashboard.back)

/**
 * The notifications that need action.
 * @param {Array<object>} notifications
 * @returns {Array<object>}
 */
const notificationsNeedingAction = (notifications) =>
  notifications.filter(({ needsAction }) => needsAction)

/**
 * The notifications whose status has changed.
 * @param {Array<object>} notifications
 * @returns {Array<object>}
 */
const notificationsWithStatusChange = (notifications) =>
  notifications.filter(({ hasStatusChange }) => hasStatusChange)

function paginationOf({ currentPage, pageCount, addressOfNumber, words }) {
  if (pageCount <= 1) {
    return { items: null, next: null, previous: null }
  }
  return {
    items: Array.from({ length: pageCount }, (_, index) => ({
      number: String(index + 1),
      href: addressOfNumber(index + 1),
      current: index + 1 === currentPage
    })),
    next:
      currentPage < pageCount
        ? { href: addressOfNumber(currentPage + 1), text: words.next }
        : null,
    previous:
      currentPage > 1
        ? { href: addressOfNumber(currentPage - 1), text: words.previous }
        : null
  }
}

/**
 * The page of the notifications the query's `page` asks for, at the page size
 * of the dashboard notifications: the notifications shown, the position of the
 * first, the current page number and the pagination, whose links open the list
 * address with the kept query and each page number after the first.
 * @param {Array<object>} notifications
 * @param {object} options
 * @param {object} options.query the request query
 * @param {object} options.words the dashboard words, with `previous` and `next`
 * @param {string} options.address the list address
 * @param {object} options.keptQuery the query every page link keeps
 * @returns {{ shown: Array<object>, start: number, currentPage: number, pagination: object }}
 */
function pageOfNotifications(
  notifications,
  { query, words, address, keptQuery }
) {
  const addressOfNumber = (number) =>
    addressWithQuery(address, {
      ...keptQuery,
      page: number > 1 ? number : ''
    })
  const { pageSize } = readHerokuOnlyData('dashboard-notifications')
  const pageCount = Math.max(1, Math.ceil(notifications.length / pageSize))
  const currentPage = Math.min(
    Math.max(1, Number.parseInt(queryValueOf(query, 'page'), 10) || 1),
    pageCount
  )
  const start = (currentPage - 1) * pageSize
  return {
    shown: notifications.slice(start, start + pageSize),
    start,
    currentPage,
    pagination: paginationOf({ currentPage, pageCount, words, addressOfNumber })
  }
}

function pagedListOf(ctx, notifications, { notificationType }) {
  const { journey, page, query } = ctx
  const words = page.content.text.dashboard
  const sort = queryValueOf(query, 'sort')
  const address = addressOfPage(journey, page.id)
  const { shown, start, currentPage, pagination } = pageOfNotifications(
    notifications,
    {
      query,
      words,
      address,
      keptQuery: { category: notificationType, sort }
    }
  )
  return {
    notifications: shown.map((notification) =>
      crossTypeNotificationCardOf(ctx, notification, words)
    ),
    notificationType,
    currentPage,
    searchAction: address,
    sortItems: readHerokuOnlyData('dashboard-notifications').sortItems.map(
      (item) => ({ ...item, selected: item.value === sort })
    ),
    resultsText: notifications.length
      ? filled(words.showing, {
          from: start + 1,
          to: start + shown.length,
          total: notifications.length
        })
      : words.showingNone,
    pagination
  }
}

const withDashboardHref = (ctx, section) => ({
  ...section,
  dashboardHref: isNotificationType(section.id)
    ? addressOfPage(ctx.journey, section.id)
    : PLACEHOLDER_ADDRESS
})

const typeSectionOf = (ctx, section) => {
  const { cards } = ctx.page.content.text
  const withNotificationType = { query: { category: section.id } }
  return {
    ...withDashboardHref(ctx, section),
    tasksHref: linkAddressOf(
      ctx,
      cards.actionNeeded.link,
      withNotificationType
    ),
    updatesHref: linkAddressOf(
      ctx,
      cards.statusUpdates.link,
      withNotificationType
    )
  }
}

const placeholderSectionOf = (ctx, section) => ({
  ...withDashboardHref(ctx, section),
  tasksHref: PLACEHOLDER_ADDRESS,
  updatesHref: PLACEHOLDER_ADDRESS,
  inspectionHref: PLACEHOLDER_ADDRESS
})

const dashboardHomePage = {
  get(ctx, model) {
    const words = ctx.page.content.text
    Object.assign(model, {
      createNotificationHref: linkAddressOf(ctx, words.createNew),
      templatesHref: linkAddressOf(ctx, words.useTemplate),
      messagesHref: PLACEHOLDER_ADDRESS,
      sections: words.sections.map((section) =>
        isNotificationType(section.id)
          ? typeSectionOf(ctx, section)
          : placeholderSectionOf(ctx, section)
      )
    })
  }
}

const dashboardSectionsPage = {
  get(ctx, model) {
    model.sections = ctx.page.content.text.sections.map((section) =>
      withDashboardHref(ctx, section)
    )
  }
}

const dashboardActionsPage = {
  get(ctx, model) {
    const notificationType = notificationTypeOf(ctx)
    Object.assign(model, {
      list: pagedListOf(
        ctx,
        notificationsNeedingAction(notificationsOf(ctx, notificationType)),
        { notificationType }
      ),
      backLink: backLinkOf(ctx, notificationType)
    })
  }
}

const dashboardInspectionPage = {
  get(ctx, model) {
    Object.assign(model, {
      list: pagedListOf(
        ctx,
        notificationsOf(ctx, '').filter(
          ({ chosenForInspection }) => chosenForInspection
        ),
        { notificationType: '' }
      ),
      backLink: backLinkOf(ctx, '')
    })
  }
}

const dashboardChangesPage = {
  get(ctx, model) {
    const notificationType = notificationTypeOf(ctx)
    const words = ctx.page.content.text
    const changed = notificationsWithStatusChange(
      notificationsOf(ctx, notificationType)
    )
    Object.assign(model, {
      backLink: backLinkOf(ctx, notificationType),
      sections: words.sections
        .map((section) => ({
          ...section,
          notifications: changed
            .filter(
              ({ statusChangeCategory }) => statusChangeCategory === section.id
            )
            .map((notification) =>
              crossTypeNotificationCardOf(ctx, notification, words.dashboard)
            )
        }))
        .filter(({ notifications }) => notifications.length > 0)
    })
  }
}

module.exports = {
  notificationsNeedingAction,
  notificationsWithStatusChange,
  pageOfNotifications,
  dashboardHomePage,
  dashboardSectionsPage,
  dashboardActionsPage,
  dashboardChangesPage,
  dashboardInspectionPage
}
