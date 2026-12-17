const { ensureDraftReference } = require('./draft-reference')
const { originPage } = require('./origin')
const { whatAreYouImportingPage } = require('./what-are-you-importing')
const { reasonForImportPage } = require('./reason-for-import')
const { consignmentDetailsPage } = require('./consignment-details')
const {
  animalIdentificationDetailsPage
} = require('./animal-identification-details')
const { additionalAnimalDetailsPage } = require('./additional-animal-details')
const { arrivalDetailsPage } = require('./arrival-details')
const { transitCountriesPage } = require('./transit-countries')
const { transporterPage } = require('./transporter')
const { startNotification } = require('./start-notification')

const hooks = {
  context(ctx) {
    ensureDraftReference(ctx.data)
  },

  routes(router, journey) {
    const startPath = `${journey.basePath}/start`
    router.get(startPath, (req, res) => {
      startNotification(req.session.data)
      res.redirect(`${journey.basePath}/${journey.start}`)
    })
    return { START_NOTIFICATION: startPath }
  },

  'origin-of-the-import': originPage,
  'what-are-you-importing': whatAreYouImportingPage,
  'reason-for-import': reasonForImportPage,
  'consignment-details': consignmentDetailsPage,
  'animal-identification-details': animalIdentificationDetailsPage,
  'additional-animal-details': additionalAnimalDetailsPage,
  'arrival-details': arrivalDetailsPage,
  'transit-countries': transitCountriesPage,
  transporter: transporterPage
}

module.exports = hooks
