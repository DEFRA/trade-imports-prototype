const { addressOfPage } = require('./journey-pages')
const { readHerokuOnlyData } = require('./heroku-only-data')
const {
  answersOfListedNotification,
  listedNotificationOf,
  saveDraftNotification
} = require('./dashboard-notifications')
const { matchDraftReferenceToFormat } = require('./draft-reference')
const { startNotification } = require('./start-notification')
const { notificationTypeOfCategoryLabel } = require('./notification-types')
const { linkAddressOf } = require('./page-links')
const { keepAnswersBeforeAmend } = require('./notification-mode')
const { REFERENCE_QUERY_NAME, requestedValue } = require('./page-subject')

const notificationRequestedBy = (ctx) =>
  listedNotificationOf(
    ctx.data,
    ctx.page.content.text,
    requestedValue(ctx, REFERENCE_QUERY_NAME)
  )

function redirectForUnknownNotification(ctx, unknownReferenceAddressOf) {
  console.warn('Notification not found, redirected to the dashboard', {
    journeyId: ctx.journey.id,
    pageId: ctx.page.id,
    reference: requestedValue(ctx, REFERENCE_QUERY_NAME)
  })
  return { redirect: unknownReferenceAddressOf(ctx) }
}

const titleCased = (text) =>
  text
    .split(/\s+/)
    .filter(Boolean)
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1).toLowerCase())
    .join(' ')

function speciesGroupsOf(ctx, { reference, selectedSpecies = [] }) {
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

const speciesLabelOf = (ctx, answers) =>
  [...speciesGroupsOf(ctx, answers)]
    .map(
      ([commodityName, latinNames]) =>
        `${commodityName} (${latinNames.join(', ')})`
    )
    .join(', ')

const animalCountOf = ({ numberOfAnimals }) =>
  Object.values(numberOfAnimals ?? {}).reduce(
    (total, count) => total + Number(count),
    0
  )

function summaryRowsOf(ctx, notification) {
  const words = ctx.page.content.text
  const answers = answersOfListedNotification(notification)
  return [
    [words.referenceLabel, notification.reference],
    [words.commodityLabel, speciesLabelOf(ctx, answers)],
    [words.numberLabel, String(animalCountOf(answers))],
    [words.originLabel, answers.countryOfOrigin]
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

const deleteNotificationPageOf = ({
  unknownReferenceAddressOf,
  deletedNotificationAddressOf
}) => ({
  load(ctx) {
    return notificationRequestedBy(ctx)
      ? undefined
      : redirectForUnknownNotification(ctx, unknownReferenceAddressOf)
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
        : redirectForUnknownNotification(ctx, unknownReferenceAddressOf)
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
    return { redirect: deletedNotificationAddressOf(ctx, notification) }
  }
})

const reviewAddressOf = (ctx, reference) =>
  addressOfPage(ctx.journey, 'review-notification', {
    [REFERENCE_QUERY_NAME]: reference
  })

function startNotificationWith(ctx, answers) {
  startNotification(ctx.data, { sessionKeys: ctx.journey.session })
  Object.assign(ctx.data, structuredClone(answers))
}

function startAmend(ctx, notification) {
  startNotificationWith(ctx, answersOfListedNotification(notification))
  Object.assign(ctx.data, {
    notificationReference: notification.reference,
    amendedNotificationReference: notification.reference
  })
  keepAnswersBeforeAmend(ctx.data)
  console.info('Amend started', {
    journeyId: ctx.journey.id,
    pageId: ctx.page.id,
    reference: notification.reference
  })
  return { redirect: addressOfPage(ctx.journey, 'review-notification') }
}

const isResumeRequested = (ctx) => requestedValue(ctx, 'resume') === '1'

const amendNotificationPageOf = ({ unknownReferenceAddressOf }) => ({
  load(ctx) {
    const notification = notificationRequestedBy(ctx)
    if (!notification) {
      return redirectForUnknownNotification(ctx, unknownReferenceAddressOf)
    }
    return isResumeRequested(ctx) ? startAmend(ctx, notification) : undefined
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
  },

  validate(ctx) {
    const notification = notificationRequestedBy(ctx)
    return {
      ok: true,
      value: notification
        ? { notification }
        : redirectForUnknownNotification(ctx, unknownReferenceAddressOf)
    }
  },

  process(ctx, { redirect, notification }) {
    return redirect ? { redirect } : startAmend(ctx, notification)
  }
})

const cancelAmendPageOf = ({ unknownReferenceAddressOf }) => ({
  load(ctx) {
    const reference = ctx.data.amendedNotificationReference
    if (!reference) {
      console.warn('No notification is being amended, redirected', {
        journeyId: ctx.journey.id,
        pageId: ctx.page.id
      })
      return { redirect: unknownReferenceAddressOf(ctx) }
    }
    startNotification(ctx.data, { sessionKeys: ctx.journey.session })
    console.info('Amend cancelled', {
      journeyId: ctx.journey.id,
      pageId: ctx.page.id,
      reference
    })
    return { redirect: reviewAddressOf(ctx, reference) }
  }
})

function carriedOverAnswersOf(answers) {
  const carriedOverAnswerKeys = [
    'countryOfOrigin',
    'regionOfOriginRequired',
    'regionOfOriginCode',
    'regionOfOriginCodeSuffix',
    'internalReference',
    'selectedSpecies',
    'commoditySelections',
    'commodityId',
    'commodityCode',
    'commodityName',
    'notificationType',
    'importReason',
    'internalMarketPurpose',
    'transhipmentDestinationCountry',
    'transitExitBorderControlPost',
    'transitDestinationCountry',
    'temporaryAdmissionExitDate',
    'temporaryAdmissionPortOfExit',
    'certificationPurpose',
    'unweanedAnimals',
    'storageTemperature',
    'placeOfOriginAddress',
    'placeOfOriginAddressId',
    'consignorAddress',
    'consignorAddressId',
    'consigneeAddress',
    'consigneeAddressId',
    'importerAddress',
    'importerAddressId',
    'placeOfDestinationAddress',
    'placeOfDestinationAddressId',
    'cphNumber',
    'permanentAddress',
    'permanentAddressId',
    'permanentAddressSameAsDestination',
    'permanentAddressSummary',
    'permanentAnimalAddresses'
  ]
  return Object.fromEntries(
    carriedOverAnswerKeys
      .filter((key) => answers[key] !== undefined)
      .map((key) => [key, answers[key]])
  )
}

const copyAsNewPageOf = ({ unknownReferenceAddressOf }) => ({
  load(ctx) {
    const notification = notificationRequestedBy(ctx)
    if (!notification) {
      return redirectForUnknownNotification(ctx, unknownReferenceAddressOf)
    }
    const answers = answersOfListedNotification(notification)
    startNotificationWith(ctx, {
      ...carriedOverAnswersOf(answers),
      notificationType:
        answers.notificationType ||
        notificationTypeOfCategoryLabel(notification.categoryLabel)
    })
    matchDraftReferenceToFormat(ctx.data)
    saveDraftNotification(ctx)
    console.info('Notification copied as new', {
      journeyId: ctx.journey.id,
      pageId: ctx.page.id,
      sourceReference: notification.reference,
      reference: ctx.data.notificationReference
    })
    return { redirect: addressOfPage(ctx.journey, 'notification-hub') }
  }
})

const makeTemplatePageOf = ({ unknownReferenceAddressOf }) => ({
  load(ctx) {
    const notification = notificationRequestedBy(ctx)
    if (!notification) {
      return redirectForUnknownNotification(ctx, unknownReferenceAddressOf)
    }
    startNotificationWith(ctx, answersOfListedNotification(notification))
    ctx.data.templateBeingMade = { madeFromReference: notification.reference }
    console.info('Template started from a notification', {
      journeyId: ctx.journey.id,
      pageId: ctx.page.id,
      reference: notification.reference
    })
    return { redirect: addressOfPage(ctx.journey, 'create-template') }
  }
})

const cancelMakeTemplatePageOf = ({ unknownReferenceAddressOf }) => ({
  load(ctx) {
    const reference = ctx.data.templateBeingMade?.madeFromReference
    if (!reference) {
      console.warn(
        'No template is being made from a notification, redirected',
        {
          journeyId: ctx.journey.id,
          pageId: ctx.page.id
        }
      )
      return { redirect: unknownReferenceAddressOf(ctx) }
    }
    startNotification(ctx.data, { sessionKeys: ctx.journey.session })
    console.info('Template from a notification cancelled', {
      journeyId: ctx.journey.id,
      pageId: ctx.page.id,
      reference
    })
    return { redirect: reviewAddressOf(ctx, reference) }
  }
})

/**
 * The hooks of the pages that act on a listed notification: delete it, amend
 * it (confirmed, or straight away with resume=1 in the query), cancel the
 * amend, copy it as a new draft, make a template from it and cancel making
 * that template. Each redirects to the address unknownReferenceAddressOf
 * gives when it has nothing to act on.
 * @param {object} options
 * @param {function(object): string} options.unknownReferenceAddressOf - the address, given the hook context, a reference no listed notification has redirects to
 * @param {function(object, object): string} options.deletedNotificationAddressOf - the address, given the hook context and the deleted notification, a delete redirects to
 * @returns {{ deleteNotificationPage: object, amendNotificationPage: object, cancelAmendPage: object, copyAsNewPage: object, makeTemplatePage: object, cancelMakeTemplatePage: object }}
 */
const notificationActionPagesOf = (options) => ({
  deleteNotificationPage: deleteNotificationPageOf(options),
  amendNotificationPage: amendNotificationPageOf(options),
  cancelAmendPage: cancelAmendPageOf(options),
  copyAsNewPage: copyAsNewPageOf(options),
  makeTemplatePage: makeTemplatePageOf(options),
  cancelMakeTemplatePage: cancelMakeTemplatePageOf(options)
})

module.exports = { speciesGroupsOf, notificationActionPagesOf }
