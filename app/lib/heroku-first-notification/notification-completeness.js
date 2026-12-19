const addressSections = require('./address-sections')
const commodities = require('../converted-heroku/commodities')
const { hasContactAddress } = require('./contact-addresses')
const {
  isIdentificationComplete,
  meetsIdentifierMinimum
} = require('../converted-heroku/identification-entries')
const { wordsOfPage } = require('../converted-heroku/journey-pages')
const {
  isWholeNumberOfAtLeastOne,
  listOf,
  trimmed
} = require('../converted-heroku/posted-values')
const {
  isImportReasonComplete
} = require('../converted-heroku/reason-for-import')
const {
  certificationPurposeOptionsOf,
  unweanedOptionsOf
} = require('../converted-heroku/additional-animal-details')
const {
  meansOfTransportOptionsOf
} = require('../converted-heroku/arrival-details')
const {
  isArrivalDateWithinPickerBounds,
  portOfEntryLabels
} = require('../converted-heroku/transport')

const isOriginComplete = (data) =>
  trimmed(data.countryOfOrigin) !== '' &&
  (data.regionOfOriginRequired === 'No' ||
    (data.regionOfOriginRequired === 'Yes' &&
      trimmed(data.regionOfOriginCodeSuffix) !== ''))

const isConsignmentDetailsComplete = (data) =>
  commodities.hasChosenCommodity(data) &&
  commodities
    .chosenSpeciesIds(data)
    .every(
      (speciesId) =>
        commodities.speciesMatchOf(speciesId) &&
        isWholeNumberOfAtLeastOne(data.numberOfAnimals?.[speciesId])
    )

const isListed = (options, answer) =>
  options.some(({ value }) => value === answer)

const isAdditionalDetailsComplete = (data, words) =>
  isListed(certificationPurposeOptionsOf(words), data.certificationPurpose) &&
  (!commodities.asksAboutUnweanedAnimals(data) ||
    isListed(unweanedOptionsOf(words), data.unweanedAnimals))

const isArrivalComplete = (data, words) =>
  isArrivalDateWithinPickerBounds(data.arrivalDateAtPort) &&
  portOfEntryLabels().some(
    (label) => label.toLowerCase() === trimmed(data.portOfEntry).toLowerCase()
  ) &&
  isListed(meansOfTransportOptionsOf(words), data.meansOfTransport) &&
  trimmed(data.transportIdentification) !== '' &&
  trimmed(data.transportDocumentReference) !== ''

/**
 * Whether each part of the notification holds what the review asks for. The
 * listed options each part checks are read from the page that owns them.
 */
function completenessOf({ data, journey }) {
  return {
    origin: isOriginComplete(data),
    commodity: commodities.hasChosenCommodity(data),
    consignmentDetails: isConsignmentDetailsComplete(data),
    additionalDetails: isAdditionalDetailsComplete(
      data,
      wordsOfPage(journey, 'additional-animal-details')
    ),
    importReason: isImportReasonComplete(
      data,
      wordsOfPage(journey, 'reason-for-import')
    ),
    arrival: isArrivalComplete(data, wordsOfPage(journey, 'arrival-details')),
    transporter: Boolean(data.transporter?.name),
    addresses: addressSections.areAllSectionsComplete(data),
    identifierMinimum: meetsIdentifierMinimum(data),
    contactAddress: hasContactAddress(data)
  }
}

/**
 * Whether each task row of the notification overview is complete: the parts
 * the review checks, with every animal identified, a transit country chosen
 * and a document uploaded.
 */
function overviewStatusesOf(ctx) {
  const { data } = ctx
  const completeness = completenessOf(ctx)
  return {
    origin: completeness.origin,
    commodity: completeness.commodity,
    importReason: completeness.importReason,
    consignmentDetails: completeness.consignmentDetails,
    identification: isIdentificationComplete(data),
    additionalDetails: completeness.additionalDetails,
    arrival: completeness.arrival,
    transitCountries:
      listOf(data.transitCountries, 'transitCountries').length > 0,
    transporter: completeness.transporter,
    uploadedDocuments: (data.uploadedDocuments ?? []).length > 0,
    addresses: completeness.addresses,
    contactAddress: completeness.contactAddress
  }
}

/**
 * Whether every part of the notification holds what the review asks for.
 */
const isNotificationComplete = (ctx) =>
  Object.values(completenessOf(ctx)).every(Boolean)

module.exports = {
  completenessOf,
  overviewStatusesOf,
  isNotificationComplete
}
