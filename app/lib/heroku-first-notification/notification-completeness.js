const addressSections = require('./address-sections')
const commodities = require('./commodities')
const { hasContactAddress } = require('./contact-addresses')
const { meetsIdentifierMinimum } = require('./identification-entries')
const { wordsOfPage } = require('./page-words')
const { trimmed } = require('./posted-values')
const { isImportReasonComplete } = require('./reason-for-import')
const {
  certificationPurposeOptionsOf,
  unweanedOptionsOf
} = require('./additional-animal-details')
const { meansOfTransportOptionsOf } = require('./arrival-details')
const {
  isArrivalDateWithinPickerBounds,
  portOfEntryLabels
} = require('./transport')

const isOriginComplete = (data) =>
  trimmed(data.countryOfOrigin) !== '' &&
  (data.regionOfOriginRequired === 'No' ||
    (data.regionOfOriginRequired === 'Yes' &&
      trimmed(data.regionOfOriginCodeSuffix) !== ''))

const isWholeNumberOfAtLeastOne = (answer) =>
  /^\d+$/.test(String(answer ?? '')) && Number(answer) >= 1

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
 * Whether every part of the notification holds what the review asks for.
 */
const isNotificationComplete = (ctx) =>
  Object.values(completenessOf(ctx)).every(Boolean)

module.exports = { completenessOf, isNotificationComplete }
