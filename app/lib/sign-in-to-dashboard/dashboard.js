const { filled } = require('../converted-heroku/filled-text')
const { linkAddressOf } = require('../converted-heroku/page-links')
const { typeDashboardPageOf } = require('../converted-heroku/type-dashboard')
const { changeImportTypeLinkOf } = require('./import-type')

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

const typeDashboardPage = typeDashboardPageOf()

const importTypeDashboardPage = {
  get(ctx, model) {
    typeDashboardPage.get(ctx, model)
    Object.assign(
      model,
      serviceUpdateModelOf(ctx, ctx.page.content.text.dashboard),
      {
        changeImportType: changeImportTypeLinkOf(ctx)
      }
    )
  }
}

module.exports = { importTypeDashboardPage }
