const { matchDraftReferenceToFormat } = require('./draft-reference')
const { addressOfPage } = require('./journey-pages')
const { startNotification } = require('./start-notification')
const { originPage } = require('./origin')
const { whatAreYouImportingPageOf } = require('./what-are-you-importing')
const { reasonForImportPage } = require('./reason-for-import')
const { consignmentDetailsPageOf } = require('./consignment-details')
const {
  animalIdentificationDetailsPageOf
} = require('./animal-identification-details')
const { additionalAnimalDetailsPage } = require('./additional-animal-details')
const { arrivalDetailsPage } = require('./arrival-details')
const { transitCountriesPage } = require('./transit-countries')
const { transporterPageOf } = require('./transporter')
const {
  transporterAddPage,
  transporterAddPrivatePageOf,
  transporterAddCommercialPageOf
} = require('./transporter-add')

/**
 * The address that starts a new notification in a journey.
 * @param {{ basePath: string }} journey
 * @returns {string} the journey's base path followed by `/start`
 */
const startAddressOf = (journey) => `${journey.basePath}/start`

/**
 * The hooks of the first notification design, from the origin of the import
 * to the transporter and its add pages, keyed by page id: a `context` hook
 * that matches the draft reference to the GBN format on every page, and a
 * `routes` hook whose start address starts a new notification and opens the
 * journey's start page.
 * @param {{ dashboardAddressOf: (ctx: object) => string }} options - the
 *   dashboard address the add a transporter pages return to
 * @returns {object} the hooks keyed by page id, with `context` and `routes`
 */
const firstNotificationPageHooksOf = ({ dashboardAddressOf }) => ({
  context(ctx) {
    matchDraftReferenceToFormat(ctx.data)
  },

  routes(router, journey) {
    const startAddress = startAddressOf(journey)
    router.get(startAddress, (req, res) => {
      startNotification(req.session.data, { sessionKeys: journey.session })
      res.redirect(addressOfPage(journey, journey.start))
    })
    return { START_NOTIFICATION: startAddress }
  },

  'origin-of-the-import': originPage,
  'what-are-you-importing': whatAreYouImportingPageOf(),
  'reason-for-import': reasonForImportPage,
  'consignment-details': consignmentDetailsPageOf(),
  'animal-identification-details': animalIdentificationDetailsPageOf(),
  'additional-animal-details': additionalAnimalDetailsPage,
  'arrival-details': arrivalDetailsPage,
  'transit-countries': transitCountriesPage,
  transporter: transporterPageOf(),
  'transporter-add': transporterAddPage,
  'transporter-add-private': transporterAddPrivatePageOf({
    dashboardAddressOf
  }),
  'transporter-add-commercial': transporterAddCommercialPageOf({
    dashboardAddressOf
  })
})

module.exports = { firstNotificationPageHooksOf, startAddressOf }
