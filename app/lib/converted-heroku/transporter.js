const { addressOfPage } = require('./journey-pages')
const { showsAuthorisationGuidance } = require('./notification-types')
const { linkAddressOf } = require('./page-links')
const { trimmed } = require('./posted-values')
const { overviewAddressOf, returnToOverview } = require('./save-and-return')
const { filled } = require('./filled-text')
const { sentenceCasedName, takeBannerName } = require('./success-banner')
const { chooseTransporter, listedTransporters } = require('./transporters')

const REMOVE_ACTION = 'remove-transporter'

/**
 * The transporter page's hooks. Every option is off unless set.
 * @param {object} [options]
 * @param {boolean} [options.showsChosenTransporterSummary] Shows a chosen transporter as a summary with Change and Remove.
 * @param {boolean} [options.addButtonBesideSearch] Puts Add a transporter next to the search.
 * @param {boolean} [options.guidanceNeedsChosenLiveAnimals] Hides the authorisation guidance until live animals is chosen as the notification type.
 */
function transporterPageOf({
  showsChosenTransporterSummary = false,
  addButtonBesideSearch = false,
  guidanceNeedsChosenLiveAnimals = false
} = {}) {
  const showsSummary = (ctx) =>
    showsChosenTransporterSummary &&
    Boolean(ctx.data.transporter?.name) &&
    !ctx.req?.query?.change

  return {
    get(ctx, model) {
      const addedName = takeBannerName(ctx.data, 'transporterSuccessMessage')
      Object.assign(model, {
        overviewAddress: overviewAddressOf(ctx),
        addTransporterHref: addressOfPage(ctx.journey, 'transporter-add'),
        changeTransporterHref: `${ctx.page.path}?change=1`,
        showsGuidance: showsAuthorisationGuidance(ctx.data.notificationType, {
          needsChosenLiveAnimals: guidanceNeedsChosenLiveAnimals
        }),
        addButtonBesideSearch,
        showsChosenTransporterSummary: showsSummary(ctx),
        chosenTransporter: ctx.data.transporter,
        removeAction: REMOVE_ACTION,
        addedMessage: addedName
          ? filled(ctx.page.content.text.addedBanner, {
              name: sentenceCasedName(addedName)
            })
          : '',
        transporters: listedTransporters(ctx.data, (transporterId) =>
          linkAddressOf(ctx, 'View details', {
            query: { addressId: transporterId, return: ctx.page.path }
          })
        ),
        selectedTransporterId: ctx.data.transporterId ?? ''
      })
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
        console.info('Chosen transporter removed', {
          journeyId: ctx.journey.id,
          pageId: ctx.page.id,
          transporterId: ctx.data.transporterId,
          reference: ctx.data.notificationReference
        })
        ctx.data.transporterId = null
        ctx.data.transporter = null
        return { redirect: ctx.page.path }
      }
      if (transporterId && !chooseTransporter(ctx.data, transporterId)) {
        ctx.data.transporterId = null
        ctx.data.transporter = null
        console.warn('Unlisted transporter ignored, none kept', {
          journeyId: ctx.journey.id,
          pageId: ctx.page.id,
          transporterId
        })
      }
      return returnToOverview(ctx)
    }
  }
}

module.exports = { transporterPageOf }
