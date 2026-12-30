const { addressOfPage } = require('./journey-pages')
const { readHerokuOnlyData } = require('./heroku-only-data')
const {
  answersOfListedNotification,
  listedNotificationOf,
  saveDraftNotification
} = require('./dashboard-notifications')
const {
  matchDraftReferenceToFormat,
  recordReferenceDrawnBeforeType
} = require('./draft-reference')
const { startNotification } = require('./start-notification')
const { notificationTypeOfCategoryLabel } = require('./notification-types')
const { linkAddressOf } = require('./page-links')
const { keepAnswersBeforeAmend } = require('./notification-mode')
const {
  REFERENCE_QUERY_NAME,
  RETURN_QUERY_NAME,
  requestedValue
} = require('./page-subject')

const notificationRequestedBy = (ctx, { referenceFormat }) =>
  listedNotificationOf(
    ctx.data,
    ctx.page.content.text,
    requestedValue(ctx, REFERENCE_QUERY_NAME),
    { referenceFormat }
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

function summaryRowsOf(
  ctx,
  { reference, answers, numberShown = String(animalCountOf(answers)) }
) {
  const words = ctx.page.content.text
  return [
    [words.referenceLabel, reference],
    [words.commodityLabel, speciesLabelOf(ctx, answers)],
    [words.numberLabel, numberShown],
    [words.originLabel, answers.countryOfOrigin]
  ].map(([key, value]) => ({ key: { text: key }, value: { text: value } }))
}

const addressOfNotificationPage = (ctx, pageId, notification) =>
  addressOfPage(ctx.journey, pageId, {
    [REFERENCE_QUERY_NAME]: notification.reference
  })

const listedNumberOf = (notification) =>
  notification.answers
    ? String(animalCountOf(notification.answers))
    : notification.quantityValue

const confirmationModelOf = (ctx, notification, cancelText) => ({
  summaryRows: summaryRowsOf(ctx, {
    reference: notification.reference,
    answers: answersOfListedNotification(notification),
    numberShown: listedNumberOf(notification)
  }),
  backLink: linkAddressOf(ctx, cancelText, {
    query: { [REFERENCE_QUERY_NAME]: notification.reference }
  })
})

const deleteNotificationPageOf = ({
  unknownReferenceAddressOf,
  deletedNotificationAddressOf,
  referenceFormat
}) => ({
  load(ctx) {
    return notificationRequestedBy(ctx, { referenceFormat })
      ? undefined
      : redirectForUnknownNotification(ctx, unknownReferenceAddressOf)
  },

  get(ctx, model) {
    const notification = notificationRequestedBy(ctx, { referenceFormat })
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
    const notification = notificationRequestedBy(ctx, { referenceFormat })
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

const amendNotificationPageOf = ({
  unknownReferenceAddressOf,
  referenceFormat
}) => ({
  load(ctx) {
    const notification = notificationRequestedBy(ctx, { referenceFormat })
    if (!notification) {
      return redirectForUnknownNotification(ctx, unknownReferenceAddressOf)
    }
    return isResumeRequested(ctx) ? startAmend(ctx, notification) : undefined
  },

  get(ctx, model) {
    const notification = notificationRequestedBy(ctx, { referenceFormat })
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
    const notification = notificationRequestedBy(ctx, { referenceFormat })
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

function refuseCancelAmendWithNothingAmended(ctx, unknownReferenceAddressOf) {
  console.warn('No notification is being amended, redirected', {
    journeyId: ctx.journey.id,
    pageId: ctx.page.id
  })
  return { redirect: unknownReferenceAddressOf(ctx) }
}

function cancelAmend(ctx, reference) {
  startNotification(ctx.data, { sessionKeys: ctx.journey.session })
  console.info('Amend cancelled', {
    journeyId: ctx.journey.id,
    pageId: ctx.page.id,
    reference
  })
  return { redirect: reviewAddressOf(ctx, reference) }
}

const cancelAmendRequested = (ctx, unknownReferenceAddressOf) => {
  const reference = ctx.data.amendedNotificationReference
  return reference
    ? cancelAmend(ctx, reference)
    : refuseCancelAmendWithNothingAmended(ctx, unknownReferenceAddressOf)
}

const isAddressOfPage = (address, pageAddress) =>
  address === pageAddress || address.startsWith(`${pageAddress}?`)

function cancelAmendBackAddressOf(ctx, reference) {
  const requested = requestedValue(ctx, RETURN_QUERY_NAME)
  const reviewAddress = addressOfPage(ctx.journey, 'review-notification')
  if (!requested) {
    return reviewAddress
  }
  const honoured =
    requested.startsWith(`${ctx.journey.basePath}/`) &&
    !isAddressOfPage(requested, ctx.page.path)
  if (honoured) {
    return requested
  }
  console.info('Return refused, the cancel amend returns to the review', {
    journeyId: ctx.journey.id,
    pageId: ctx.page.id,
    reference,
    refusedReturn: requested
  })
  return reviewAddress
}

const cancelAmendDirectlyPageOf = ({ unknownReferenceAddressOf }) => ({
  load(ctx) {
    return cancelAmendRequested(ctx, unknownReferenceAddressOf)
  }
})

const cancelAmendConfirmedOnItsOwnPageOf = ({ unknownReferenceAddressOf }) => ({
  load(ctx) {
    return ctx.data.amendedNotificationReference
      ? undefined
      : refuseCancelAmendWithNothingAmended(ctx, unknownReferenceAddressOf)
  },

  get(ctx, model) {
    const reference = ctx.data.amendedNotificationReference
    Object.assign(model, {
      summaryRows: summaryRowsOf(ctx, { reference, answers: ctx.data }),
      backLink: cancelAmendBackAddressOf(ctx, reference),
      cancelAmendAction: ctx.page.path
    })
  },

  process(ctx) {
    return cancelAmendRequested(ctx, unknownReferenceAddressOf)
  }
})

const cancelAmendPageOf = (options) =>
  options.confirmsCancelAmendOnItsOwnPage
    ? cancelAmendConfirmedOnItsOwnPageOf(options)
    : cancelAmendDirectlyPageOf(options)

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

const copyAsNewPageOf = ({ unknownReferenceAddressOf, referenceFormat }) => ({
  load(ctx) {
    const notification = notificationRequestedBy(ctx, { referenceFormat })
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
    matchDraftReferenceToFormat(ctx.data, { format: referenceFormat })
    recordReferenceDrawnBeforeType(ctx.data, { format: referenceFormat })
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

const makeTemplatePageOf = ({
  unknownReferenceAddressOf,
  referenceFormat
}) => ({
  load(ctx) {
    const notification = notificationRequestedBy(ctx, { referenceFormat })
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
 * @param {object} [options.referenceFormat] - finds each notification among those listed in this format, a format draft-reference exports, as listedNotifications does, and writes a copy's new reference in it, or in the GBN format when none is given
 * @param {boolean} [options.confirmsCancelAmendOnItsOwnPage=false] - the cancel amend page shows the amended notification's summary and a back link to the page its return query names, when that is a page of the journey other than itself, else to the review, and cancels the amend when posted; without it, opening the page cancels the amend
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
