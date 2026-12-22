const { addressOfPage } = require('./journey-pages')
const { showsAuthorisationGuidance } = require('./notification-types')
const { linkAddressOf } = require('./page-links')
const {
  MANAGE_TRANSPORTER_ID_QUERY_NAME,
  TRANSPORTER_DESIGN_QUERY_NAME,
  requestedValue
} = require('./page-subject')
const { trimmed } = require('./posted-values')
const { overviewAddressOf, returnToOverview } = require('./save-and-return')
const { filled } = require('./filled-text')
const { sentenceCasedName, takeBannerChange } = require('./success-banner')
const {
  TRANSPORTER_BANNER_KEY,
  chooseTransporter,
  clearChosenTransporter,
  isTransporterTypeFlowOn,
  listedTransporters,
  transporterTypeOf
} = require('./transporters')

const REMOVE_ACTION = 'remove-transporter'

/**
 * The fields a transporter page's log line carries: the journey, the page
 * and the notification reference, then the details.
 */
const logOf = (ctx, details = {}) => ({
  journeyId: ctx.journey.id,
  pageId: ctx.page.id,
  reference: ctx.data.notificationReference,
  ...details
})

const TRANSPORTER_TYPE_FLOW_IS_ON_FOR = { new: true, original: false }

/**
 * Switches the transporter type flow on for the session for the choice
 * `new`, and off for `original`, logging the switch.
 *
 * @param {object} ctx the hook context
 * @param {'new'|'original'} choice the transporter design chosen
 */
function switchTransporterTypeFlow(ctx, choice) {
  ctx.data.transporterTypeFlow = TRANSPORTER_TYPE_FLOW_IS_ON_FOR[choice]
  console.info(
    'Transporter type flow switched for the session',
    logOf(ctx, { choice })
  )
}

/**
 * Switches the transporter type flow on for the session when the query's
 * `transporter-design` is `new`, and off when it is `original`, logging the
 * switch. Any other value, or none, leaves the session as it is.
 */
function applyTransporterTypeFlowChoice(ctx) {
  const choice = requestedValue(
    ctx,
    TRANSPORTER_DESIGN_QUERY_NAME
  ).toLowerCase()
  if (Object.hasOwn(TRANSPORTER_TYPE_FLOW_IS_ON_FOR, choice)) {
    switchTransporterTypeFlow(ctx, choice)
  }
}

const hasChosenTransporter = (ctx) => Boolean(ctx.data.transporter?.name)

const wantsChange = (ctx) => requestedValue(ctx, 'change') === '1'

function listedTypeOf(ctx) {
  const requestedType = transporterTypeOf(requestedValue(ctx, 'type'))
  if (requestedType) {
    return requestedType
  }
  return wantsChange(ctx) && hasChosenTransporter(ctx)
    ? transporterTypeOf(ctx.data.transporter.type)
    : ''
}

const asksTransporterTypeFirst = (ctx) =>
  !listedTypeOf(ctx) &&
  (!hasChosenTransporter(ctx) ||
    wantsChange(ctx) ||
    requestedValue(ctx, 'change-type') === '1')

function bannerMessageOf(words, change) {
  if (!change?.name) {
    return ''
  }
  const { kind, name } = change
  return kind === 'updated' || kind === 'deleted'
    ? filled(words[`${kind}Banner`], { name })
    : filled(words.addedBanner, { name: sentenceCasedName(name) })
}

const searchQueryOf = (ctx) => requestedValue(ctx, 'search')

const matchesSearch = (searchQuery) => (transporter) =>
  !searchQuery || transporter.searchText.includes(searchQuery.toLowerCase())

const manageAddressesOf = (ctx, transporter) =>
  transporter.manageable
    ? {
        changeHref: addressOfPage(ctx.journey, 'change-transporter', {
          [MANAGE_TRANSPORTER_ID_QUERY_NAME]: transporter.id
        }),
        deleteHref: addressOfPage(ctx.journey, 'delete-transporter', {
          [MANAGE_TRANSPORTER_ID_QUERY_NAME]: transporter.id
        })
      }
    : {}

function typeListModelOf(ctx, transporterType) {
  const searchQuery = searchQueryOf(ctx)
  const transporters = listedTransporters(ctx.data, {
    transporterTypeFlow: true,
    transporterType
  })
    .filter(matchesSearch(searchQuery))
    .map((transporter) => ({
      ...transporter,
      ...manageAddressesOf(ctx, transporter)
    }))
  return {
    backLink: `${ctx.page.path}?change-type=1`,
    showsGuidance: false,
    showsChosenTransporterSummary: false,
    addTransporterHref: addressOfPage(
      ctx.journey,
      `transporter-add-${transporterType}`
    ),
    typeList: {
      transporterType,
      words: ctx.page.content.text.typeLists[transporterType],
      searchQuery
    },
    transporters
  }
}

/**
 * The transporter page's hooks. Every option is off unless set.
 * @param {object} [options]
 * @param {boolean} [options.showsChosenTransporterSummary] Shows a chosen transporter as a summary with Change and Remove.
 * @param {boolean} [options.addButtonBesideSearch] Puts Add a transporter next to the search.
 * @param {boolean} [options.guidanceNeedsChosenLiveAnimals] Hides the authorisation guidance until live animals is chosen as the notification type.
 * @param {boolean} [options.offersTransporterTypeFlow] Lets `?transporter-design=new` switch on, and `=original` off, for the session, the transporter type flow: the transporter type is asked first on the page `transporter-type`, then `?type=` lists that type's transporters, each one the visitor may manage with links to the pages `change-transporter` and `delete-transporter`.
 */
function transporterPageOf({
  showsChosenTransporterSummary = false,
  addButtonBesideSearch = false,
  guidanceNeedsChosenLiveAnimals = false,
  offersTransporterTypeFlow = false
} = {}) {
  const flowIsOn = (ctx) =>
    offersTransporterTypeFlow && isTransporterTypeFlowOn(ctx.data)

  const showsSummary = (ctx) =>
    showsChosenTransporterSummary &&
    hasChosenTransporter(ctx) &&
    !wantsChange(ctx)

  const fullListModelOf = (ctx) => ({
    showsGuidance:
      !flowIsOn(ctx) &&
      showsAuthorisationGuidance(ctx.data.notificationType, {
        needsChosenLiveAnimals: guidanceNeedsChosenLiveAnimals
      }),
    showsChosenTransporterSummary: showsSummary(ctx),
    addTransporterHref: addressOfPage(ctx.journey, 'transporter-add'),
    transporters: listedTransporters(ctx.data, {
      viewAddressOf: (transporterId) =>
        linkAddressOf(ctx, 'View details', {
          params: { addressId: transporterId },
          query: { return: ctx.page.path }
        })
    })
  })

  return {
    load(ctx) {
      if (!offersTransporterTypeFlow) {
        return undefined
      }
      applyTransporterTypeFlowChoice(ctx)
      if (flowIsOn(ctx) && asksTransporterTypeFirst(ctx)) {
        console.info(
          'Transporter page sent to the transporter type question',
          logOf(ctx)
        )
        return { redirect: addressOfPage(ctx.journey, 'transporter-type') }
      }
      return undefined
    },

    get(ctx, model) {
      const words = ctx.page.content.text
      const listedType = flowIsOn(ctx) ? listedTypeOf(ctx) : ''
      Object.assign(
        model,
        {
          overviewAddress: overviewAddressOf(ctx),
          changeTransporterHref: `${ctx.page.path}?change=1`,
          addButtonBesideSearch,
          chosenTransporter: ctx.data.transporter,
          removeAction: REMOVE_ACTION,
          successBanner: bannerMessageOf(
            words,
            takeBannerChange(ctx.data, TRANSPORTER_BANNER_KEY)
          ),
          selectedTransporterId: ctx.data.transporterId ?? ''
        },
        listedType ? typeListModelOf(ctx, listedType) : fullListModelOf(ctx)
      )
    },

    validate(ctx) {
      return {
        ok: true,
        value: {
          transporterId: trimmed(ctx.body.transporterId),
          removed: ctx.body.action === REMOVE_ACTION
        }
      }
    },

    process(ctx, { transporterId, removed }) {
      if (removed) {
        console.info(
          'Chosen transporter removed',
          logOf(ctx, { transporterId: ctx.data.transporterId })
        )
        clearChosenTransporter(ctx.data)
        return { redirect: ctx.page.path }
      }
      if (
        transporterId &&
        !chooseTransporter(ctx.data, transporterId, {
          transporterTypeFlow: flowIsOn(ctx)
        })
      ) {
        clearChosenTransporter(ctx.data)
        console.warn(
          'Unlisted transporter ignored, none kept',
          logOf(ctx, { transporterId })
        )
      }
      return returnToOverview(ctx)
    }
  }
}

module.exports = {
  applyTransporterTypeFlowChoice,
  logOf,
  switchTransporterTypeFlow,
  transporterPageOf
}
