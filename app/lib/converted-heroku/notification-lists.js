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

const notificationsOf = (ctx, notificationType, { referenceFormat }) =>
  listedNotifications(ctx.data, ctx.page.content.text, {
    notificationType,
    referenceFormat
  })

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

/**
 * The sort options given, else the dashboard notifications' own, with the one
 * the sort asks for selected.
 * @param {string} sort the sort the query asks for
 * @param {Array<{ value: string, text: string }>} [options] the sort options
 * @returns {Array<{ value: string, text: string, selected: boolean }>}
 */
const sortItemsOf = (
  sort,
  options = readHerokuOnlyData('dashboard-notifications').sortItems
) =>
  options.map((item) => ({
    ...item,
    selected: item.value === sort
  }))

/**
 * The words saying which notifications of the list are shown: the page
 * words' `results.some` filled with the first and last shown positions and the
 * total, or `results.none` when the list is empty.
 * @param {{ start: number, shownCount: number, total: number }} shownPage the position of the first notification shown, from 0, how many are shown, and how many the list holds
 * @param {{ results: { some: string, none: string } }} words
 * @returns {string}
 */
const resultsTextOf = ({ start, shownCount, total }, words) =>
  total === 0
    ? words.results.none
    : filled(words.results.some, {
        start: start + 1,
        end: start + shownCount,
        total
      })

function pagedListOf(
  ctx,
  notifications,
  { notificationType, showsCategoryCaption }
) {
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
      crossTypeNotificationCardOf(ctx, notification, words, {
        showsCategoryCaption
      })
    ),
    notificationType,
    currentPage,
    searchAction: address,
    sortItems: sortItemsOf(sort),
    resultsText: resultsTextOf(
      { start, shownCount: shown.length, total: notifications.length },
      words
    ),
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

const dashboardActionsPageOf = (listOptions) => ({
  get(ctx, model) {
    const notificationType = notificationTypeOf(ctx)
    Object.assign(model, {
      list: pagedListOf(
        ctx,
        notificationsNeedingAction(
          notificationsOf(ctx, notificationType, listOptions)
        ),
        { notificationType, ...listOptions }
      ),
      backLink: backLinkOf(ctx, notificationType)
    })
  }
})

const dashboardInspectionPageOf = (listOptions) => ({
  get(ctx, model) {
    Object.assign(model, {
      list: pagedListOf(
        ctx,
        notificationsOf(ctx, '', listOptions).filter(
          ({ chosenForInspection }) => chosenForInspection
        ),
        { notificationType: '', ...listOptions }
      ),
      backLink: backLinkOf(ctx, '')
    })
  }
})

const changedNotificationsOfSection = (ctx, changed, section, listOptions) =>
  changed
    .filter(({ statusChangeCategory }) => statusChangeCategory === section.id)
    .map((notification) =>
      crossTypeNotificationCardOf(
        ctx,
        notification,
        ctx.page.content.text.dashboard,
        listOptions
      )
    )

const dashboardChangesPageOf = (listOptions) => ({
  get(ctx, model) {
    const notificationType = notificationTypeOf(ctx)
    const changed = notificationsWithStatusChange(
      notificationsOf(ctx, notificationType, listOptions)
    )
    Object.assign(model, {
      backLink: backLinkOf(ctx, notificationType),
      sections: ctx.page.content.text.sections
        .map((section) => ({
          ...section,
          notifications: changedNotificationsOfSection(
            ctx,
            changed,
            section,
            listOptions
          )
        }))
        .filter(({ notifications }) => notifications.length > 0)
    })
  }
})

/**
 * The hooks of the pages that list notifications across types: those that
 * need action, those whose status changed, grouped by the change, and those
 * chosen for inspection. Each lists the notification type the query's
 * category asks for, or every type, and goes back to that type's dashboard,
 * or to the page's Back link.
 * @param {object} [options]
 * @param {object} [options.referenceFormat] - lists in this format, a format draft-reference exports, as listedNotifications does
 * @param {boolean} [options.showsCategoryCaption=false] - gives each card its category as a caption
 * @returns {{ dashboardActionsPage: object, dashboardChangesPage: object, dashboardInspectionPage: object }}
 */
const notificationListPagesOf = ({
  referenceFormat,
  showsCategoryCaption = false
} = {}) => {
  const listOptions = { referenceFormat, showsCategoryCaption }
  return {
    dashboardActionsPage: dashboardActionsPageOf(listOptions),
    dashboardChangesPage: dashboardChangesPageOf(listOptions),
    dashboardInspectionPage: dashboardInspectionPageOf(listOptions)
  }
}

module.exports = {
  notificationsNeedingAction,
  notificationsWithStatusChange,
  pageOfNotifications,
  resultsTextOf,
  sortItemsOf,
  dashboardHomePage,
  dashboardSectionsPage,
  notificationListPagesOf
}
