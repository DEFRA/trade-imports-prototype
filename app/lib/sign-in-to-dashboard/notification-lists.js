const { readHerokuOnlyData } = require('../converted-heroku/heroku-only-data')
const {
  addressOfPage,
  wordsOfPage
} = require('../converted-heroku/journey-pages')
const { trimmed } = require('../converted-heroku/posted-values')
const { filled } = require('../converted-heroku/filled-text')
const { listedExamples } = require('./notification-examples')
const { crossTypeNotificationCardOf } = require('./notification-cards')
const {
  addressWithQuery,
  linkAddressOf
} = require('../converted-heroku/page-links')

const CATEGORY_PAGE_IDS = ['live-animals', 'germinal-products']
const PLACEHOLDER_ADDRESS = '#'

const queryValueOf = (query, name) => trimmed(query[name])

const categoryOf = ({ query }) => {
  const requested = queryValueOf(query, 'category')
  return CATEGORY_PAGE_IDS.includes(requested) ? requested : ''
}

const examplesOf = (ctx, category) => {
  const { journey, page, data } = ctx
  const categoryName = category
    ? wordsOfPage(journey, 'choose').types[category].dashboardName
    : undefined
  return listedExamples(data, page.content.text.dashboard, categoryName)
}

const backLinkOf = ({ journey }, category) =>
  addressOfPage(journey, category || 'dashboard-home')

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

function pagedListOf(ctx, notifications, { category }) {
  const { journey, page, query } = ctx
  const words = page.content.text.dashboard
  const pageSize = readHerokuOnlyData('dashboard-notifications').pageSize
  const sort = queryValueOf(query, 'sort')
  const pageCount = Math.max(1, Math.ceil(notifications.length / pageSize))
  const currentPage = Math.min(
    Math.max(1, Number.parseInt(queryValueOf(query, 'page'), 10) || 1),
    pageCount
  )
  const start = (currentPage - 1) * pageSize
  const shown = notifications.slice(start, start + pageSize)
  const address = addressOfPage(journey, page.id)
  return {
    notifications: shown.map((notification) =>
      crossTypeNotificationCardOf(ctx, notification, words)
    ),
    category,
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
    pagination: paginationOf({
      currentPage,
      pageCount,
      words,
      addressOfNumber: (number) =>
        addressWithQuery(address, {
          category,
          sort,
          page: number > 1 ? number : ''
        })
    })
  }
}

const dashboardHomePage = {
  get(ctx, model) {
    const { journey, page } = ctx
    const words = page.content.text
    Object.assign(model, {
      createNotificationHref: linkAddressOf(ctx, words.createNew),
      templatesHref: addressOfPage(journey, 'templates'),
      messagesHref: PLACEHOLDER_ADDRESS,
      sections: words.sections.map((section) =>
        CATEGORY_PAGE_IDS.includes(section.id)
          ? {
              ...section,
              dashboardHref: addressOfPage(journey, section.id),
              tasksHref: addressOfPage(journey, 'dashboard-actions', {
                category: section.id
              }),
              updatesHref: addressOfPage(journey, 'dashboard-changes', {
                category: section.id
              })
            }
          : {
              ...section,
              dashboardHref: PLACEHOLDER_ADDRESS,
              tasksHref: PLACEHOLDER_ADDRESS,
              updatesHref: PLACEHOLDER_ADDRESS,
              inspectionHref: PLACEHOLDER_ADDRESS
            }
      )
    })
  }
}

const dashboardActionsPage = {
  get(ctx, model) {
    const category = categoryOf(ctx)
    Object.assign(model, {
      list: pagedListOf(
        ctx,
        examplesOf(ctx, category).filter(({ needsAction }) => needsAction),
        { category }
      ),
      backLink: backLinkOf(ctx, category)
    })
  }
}

const dashboardInspectionPage = {
  get(ctx, model) {
    Object.assign(model, {
      list: pagedListOf(
        ctx,
        examplesOf(ctx, '').filter(
          ({ chosenForInspection }) => chosenForInspection
        ),
        { category: '' }
      ),
      backLink: backLinkOf(ctx, '')
    })
  }
}

const dashboardChangesPage = {
  get(ctx, model) {
    const category = categoryOf(ctx)
    const words = ctx.page.content.text
    const changed = examplesOf(ctx, category).filter(
      ({ hasStatusChange }) => hasStatusChange
    )
    Object.assign(model, {
      backLink: backLinkOf(ctx, category),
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
  dashboardHomePage,
  dashboardActionsPage,
  dashboardChangesPage,
  dashboardInspectionPage
}
