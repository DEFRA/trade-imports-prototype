const {
  addressOfPage,
  wordsOfPage
} = require('../converted-heroku/journey-pages')
const {
  dashboardNotificationExample,
  readHerokuOnlyData
} = require('../converted-heroku/heroku-only-data')
const { trimmed } = require('../converted-heroku/posted-values')
const { listedExamples } = require('./notification-examples')
const { linkAddressOf } = require('../converted-heroku/page-links')

const REFERENCE_QUERY_NAME = 'reference'

const requestedReference = (ctx) =>
  trimmed(
    ctx.query[REFERENCE_QUERY_NAME] ??
      (ctx.preview ? ctx.sample?.[REFERENCE_QUERY_NAME] : undefined)
  )

const notificationRequestedBy = (ctx) =>
  listedExamples(ctx.data, ctx.page.content.text.dashboard).find(
    ({ reference }) => reference === requestedReference(ctx)
  )

function typeDashboardOf({ journey }, notification) {
  const { types } = wordsOfPage(journey, 'choose')
  return Object.keys(types).find(
    (typeId) =>
      types[typeId].dashboardName.toLowerCase() ===
      notification.categoryLabel.toLowerCase()
  )
}

function redirectForUnknownNotification(ctx) {
  console.warn('Notification not found, redirected to the dashboard', {
    journeyId: ctx.journey.id,
    pageId: ctx.page.id,
    reference: requestedReference(ctx)
  })
  return { redirect: addressOfPage(ctx.journey, 'dashboard-home') }
}

const titleCased = (text) =>
  text
    .split(/\s+/)
    .filter(Boolean)
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1).toLowerCase())
    .join(' ')

function speciesGroupsOf(ctx, { reference, selectedSpecies }) {
  const commodityRows = readHerokuOnlyData('live-commodity-rows')
  const groups = new Map()
  for (const speciesId of selectedSpecies) {
    const commodity = commodityRows.find(({ species }) =>
      species.some(({ id }) => id === speciesId)
    )
    if (!commodity) {
      console.warn('Species not found, left out of the commodity row', {
        journeyId: ctx.journey.id,
        pageId: ctx.page.id,
        reference,
        speciesId
      })
      continue
    }
    const species = commodity.species.find(({ id }) => id === speciesId)
    const latinNames = groups.get(commodity.name) ?? []
    groups.set(commodity.name, [...latinNames, titleCased(species.label)])
  }
  return groups
}

const speciesLabelOf = (ctx, example) =>
  [...speciesGroupsOf(ctx, example)]
    .map(
      ([commodityName, latinNames]) =>
        `${commodityName} (${latinNames.join(', ')})`
    )
    .join(', ')

const animalCountOf = ({ numberOfAnimals }) =>
  Object.values(numberOfAnimals).reduce(
    (total, count) => total + Number(count),
    0
  )

function summaryRowsOf(ctx, notification) {
  const words = ctx.page.content.text
  const example = dashboardNotificationExample(notification)
  return [
    [words.referenceLabel, notification.reference],
    [words.commodityLabel, speciesLabelOf(ctx, example)],
    [words.numberLabel, String(animalCountOf(example))],
    [words.originLabel, example.countryOfOrigin]
  ].map(([key, value]) => ({ key: { text: key }, value: { text: value } }))
}

const addressOfNotificationPage = (ctx, pageId, notification) =>
  addressOfPage(ctx.journey, pageId, {
    [REFERENCE_QUERY_NAME]: notification.reference
  })

const confirmationModelOf = (ctx, notification, cancelText) => ({
  summaryRows: summaryRowsOf(ctx, notification),
  backLink: linkAddressOf(ctx, cancelText, {
    query: { [REFERENCE_QUERY_NAME]: notification.reference }
  })
})

const deleteNotificationPage = {
  load(ctx) {
    return notificationRequestedBy(ctx)
      ? undefined
      : redirectForUnknownNotification(ctx)
  },

  get(ctx, model) {
    const notification = notificationRequestedBy(ctx)
    Object.assign(
      model,
      confirmationModelOf(
        ctx,
        notification,
        ctx.page.content.text.deleteConfirmation.cancel
      ),
      {
        deleteAction: addressOfNotificationPage(
          ctx,
          'delete-notification',
          notification
        )
      }
    )
  },

  validate(ctx) {
    const notification = notificationRequestedBy(ctx)
    return {
      ok: true,
      value: notification
        ? { notification }
        : redirectForUnknownNotification(ctx)
    }
  },

  process(ctx, { redirect, notification }) {
    if (redirect) {
      return { redirect }
    }
    ctx.data.deletedNotificationReferences = [
      ...(ctx.data.deletedNotificationReferences ?? []),
      notification.reference
    ]
    ctx.data.deletedNotificationReference = notification.reference
    console.info('Notification deleted', {
      journeyId: ctx.journey.id,
      pageId: ctx.page.id,
      reference: notification.reference
    })
    return {
      redirect: addressOfPage(
        ctx.journey,
        typeDashboardOf(ctx, notification) ?? 'dashboard-home'
      )
    }
  }
}

const amendNotificationPage = {
  load(ctx) {
    return notificationRequestedBy(ctx)
      ? undefined
      : redirectForUnknownNotification(ctx)
  },

  get(ctx, model) {
    const notification = notificationRequestedBy(ctx)
    Object.assign(
      model,
      confirmationModelOf(ctx, notification, ctx.page.content.text.cancel),
      {
        amendAction: linkAddressOf(ctx, ctx.page.content.text.confirm, {
          query: { [REFERENCE_QUERY_NAME]: notification.reference }
        })
      }
    )
  }
}

module.exports = {
  REFERENCE_QUERY_NAME,
  speciesGroupsOf,
  deleteNotificationPage,
  amendNotificationPage
}
