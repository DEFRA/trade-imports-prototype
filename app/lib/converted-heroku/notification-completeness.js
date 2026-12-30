const addressSections = require('./address-sections')
const commodities = require('./commodities')
const { hasContactAddress } = require('./contact-addresses')
const {
  isIdentificationComplete,
  meetsIdentifierMinimum
} = require('./identification-entries')
const { wordsOfPage } = require('./journey-pages')
const {
  isWholeNumberOfAtLeastOne,
  listOf,
  trimmed
} = require('./posted-values')
const { isImportReasonComplete } = require('./reason-for-import')
const {
  certificationPurposeOptionsOf,
  unweanedOptionsOf
} = require('./additional-animal-details')
const { meansOfTransportOptionsOf } = require('./arrival-details')
const { isMakingTemplate } = require('./notification-mode')
const {
  isArrivalDateWithinPickerBounds,
  isListedPortOfEntry
} = require('./transport')

const isOriginComplete = (data) =>
  trimmed(data.countryOfOrigin) !== '' &&
  (data.regionOfOriginRequired === 'No' ||
    (data.regionOfOriginRequired === 'Yes' &&
      trimmed(data.regionOfOriginCodeSuffix) !== ''))

const hasCountForEveryChosenSpecies = (data, countsBySpecies) =>
  commodities.hasChosenCommodity(data) &&
  commodities
    .chosenSpeciesIds(data)
    .every(
      (speciesId) =>
        commodities.speciesMatchOf(speciesId) &&
        isWholeNumberOfAtLeastOne(countsBySpecies?.[speciesId])
    )

const isConsignmentDetailsComplete = (data) =>
  data.germinalProductsOnly
    ? hasCountForEveryChosenSpecies(data, data.germinalQuantity) &&
      trimmed(data.storageTemperature) !== ''
    : hasCountForEveryChosenSpecies(data, data.numberOfAnimals)

const isListed = (options, answer) =>
  options.some(({ value }) => value === answer)

const isAdditionalDetailsComplete = (data, words) =>
  isListed(certificationPurposeOptionsOf(words), data.certificationPurpose) &&
  (!commodities.asksAboutUnweanedAnimals(data) ||
    isListed(unweanedOptionsOf(words), data.unweanedAnimals))

const isArrivalComplete = (data, words) =>
  (isMakingTemplate(data) ||
    isArrivalDateWithinPickerBounds(data.arrivalDateAtPort)) &&
  isListedPortOfEntry(data.portOfEntry) &&
  isListed(meansOfTransportOptionsOf(words), data.meansOfTransport) &&
  trimmed(data.transportIdentification) !== '' &&
  trimmed(data.transportDocumentReference) !== ''

/**
 * Whether each part of the notification holds what the review asks for. The
 * listed options each part checks are read from the page that owns them.
 */
function completenessOf(
  { data, journey },
  { asksForContactAddress, identificationOptions }
) {
  const completeness = {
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
    identifierMinimum: meetsIdentifierMinimum(data, identificationOptions)
  }
  return asksForContactAddress
    ? { ...completeness, contactAddress: hasContactAddress(data) }
    : completeness
}

/**
 * Whether each task row of the notification overview is complete: the parts
 * the review checks, with every animal identified, a transit country chosen
 * and a document uploaded.
 */
function overviewStatusesOf(ctx, options) {
  const { data } = ctx
  const completeness = completenessOf(ctx, options)
  const statuses = {
    origin: completeness.origin,
    commodity: completeness.commodity,
    importReason: completeness.importReason,
    consignmentDetails: completeness.consignmentDetails,
    identification: isIdentificationComplete(
      data,
      options.identificationOptions
    ),
    additionalDetails: completeness.additionalDetails,
    arrival: completeness.arrival,
    transitCountries:
      listOf(data.transitCountries, 'transitCountries').length > 0,
    transporter: completeness.transporter,
    uploadedDocuments: (data.uploadedDocuments ?? []).length > 0,
    addresses: completeness.addresses
  }
  return options.asksForContactAddress
    ? { ...statuses, contactAddress: completeness.contactAddress }
    : statuses
}

/**
 * Whether every part of the notification holds what the review asks for.
 */
const isNotificationComplete = (ctx, options) =>
  Object.values(completenessOf(ctx, options)).every(Boolean)

module.exports = {
  completenessOf,
  overviewStatusesOf,
  isNotificationComplete
}
