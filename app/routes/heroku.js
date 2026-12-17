//
// For guidance on how to create routes see:
// https://prototype-kit.service.gov.uk/docs/create-routes
//

const govukPrototypeKit = require('../lib/heroku')
const router = govukPrototypeKit.requests.setupRouter()
const countryOptions = require('../lib/heroku/lifted/data/countries')
const countryLabels = countryOptions.labels
const countryRegionPrefixes = require('../lib/heroku/lifted/data/country-region-prefixes')
const commodities = require('../lib/heroku/lifted/data/commodities')
const germinalProductCommodities = require('../lib/heroku/lifted/data/commodities-germinal-products')
const testing3LiveCommodities = require('../lib/heroku/lifted/data/commodities-testing3')
const { getIdentifiersForCommodityCode } = require('../lib/heroku/lifted/data/commodity-identifiers')
const { getTesting3Identification } = require('../lib/heroku/lifted/data/commodity-identifiers-testing3')
const certificationPurposeOptions = require('../lib/heroku/lifted/data/certification-purposes')
const importReasons = require('../lib/heroku/lifted/data/import-reasons')
const internalMarketPurposes = require('../lib/heroku/lifted/data/internal-market-purposes')
const ukAirports = require('../lib/heroku/lifted/data/uk-airports')
const exitBorderControlPosts = require('../lib/heroku/lifted/data/exit-border-control-posts')
const meansOfTransportOptions = require('../lib/heroku/lifted/data/means-of-transport')
const contactAddresses = require('../lib/heroku/lifted/data/contact-addresses')
const consignmentAddressSections = require('../lib/heroku/lifted/data/consignment-address-sections')
const getActiveConsignmentAddressSections = consignmentAddressSections.getActiveConsignmentAddressSections
const getActiveConsignmentAddressSectionsForCommodityCodes = consignmentAddressSections.getActiveConsignmentAddressSectionsForCommodityCodes
const consignmentAddresses = require('../lib/heroku/lifted/data/consignment-addresses')
const transporters = require('../lib/heroku/lifted/data/transporters')
const northernIrelandTransporters = require('../lib/heroku/lifted/data/transporters-northern-ireland')
const greatBritainTransporters = require('../lib/heroku/lifted/data/transporters-great-britain')
const transporterRedesignContactDetails = require('../lib/heroku/lifted/data/transporter-redesign-contact-details')
const transporterTypes = require('../lib/heroku/lifted/data/transporter-types')
const addressBookData = require('../lib/heroku/lifted/data/address-book')
const addressBookAddressTypes = require('../lib/heroku/lifted/data/address-book-address-types')
const addressBookAddCategories = require('../lib/heroku/lifted/data/address-book-add-categories')
const addressBookOriginUses = require('../lib/heroku/lifted/data/address-book-origin-uses')
const addressBookDestinationUses = require('../lib/heroku/lifted/data/address-book-destination-uses')
const addressBookBranchUses = require('../lib/heroku/lifted/data/address-book-branch-uses')
const consignmentAddressUseGroups = require('../lib/heroku/lifted/data/consignment-address-use-groups')
const getConsignmentAddressUseGroupsForSection = consignmentAddressUseGroups.getConsignmentAddressUseGroupsForSection
const getConsignmentAddressUseOptionsForSection = consignmentAddressUseGroups.getConsignmentAddressUseOptionsForSection
const getConsignmentAddressUseValuesForSection = consignmentAddressUseGroups.getConsignmentAddressUseValuesForSection
const consignmentAddAddressUsesLookup = consignmentAddressUseGroups.consignmentAddAddressUsesLookup

function getUkConsignmentLookupAddresses () {
  return addressBookLookupAddresses.addresses.filter((address) => address.country === 'United Kingdom')
}
const addressBookLookupAddresses = require('../lib/heroku/lifted/data/address-book-lookup-addresses')
const {
  getPostcodeLookupAddresses,
  getPostcodeLookupAddressById,
  getPostcodeLookupAddressesForId
} = require('../lib/heroku/lifted/utils/postcode-lookup-addresses')
const { normalisePostcode, isFullPostcode, formatPostcode } = require('../lib/heroku/lifted/utils/postcode')

// The addresses a UK address form lists: those at the postcode the user found
// the chosen address at, or the example addresses when there is none.
function getUkLookupAddressesFor (selectedLookupAddressId) {
  return getPostcodeLookupAddressesForId(selectedLookupAddressId) || getUkConsignmentLookupAddresses()
}
const dashboardData = require('../lib/heroku/lifted/data/dashboard-notifications')
const dashboardTemplates = require('../lib/heroku/lifted/data/dashboard-templates')
const testing3DashboardAmendNotifications = require('../lib/heroku/lifted/data/dashboard-notifications-testing3')
const germinalDashboardTemplates = require('../lib/heroku/lifted/data/dashboard-templates-germinal')
const testing3DashboardTemplates = require('../lib/heroku/lifted/data/dashboard-templates-testing3')
const { buildDashboardNotificationSnapshot } = require('../lib/heroku/lifted/data/dashboard-notification-snapshots')
const {
  DRAFT_NOTIFICATION_SEQUENCE,
  DRAFT_NOTIFICATION_YEAR,
  formatNotificationReference
} = require('../lib/heroku/lifted/utils/notification-reference')
const { getCommoditySearchData } = require('../lib/heroku/lifted/utils/commodity-search-data')

const TRANSIT_MEANS_OF_TRANSPORT = ['Rail', 'Road']
const MEANS_OF_TRANSPORT_ALIASES = {
  airplane: 'Air',
  air: 'Air',
  railway: 'Rail',
  rail: 'Rail',
  'road vehicle': 'Road',
  road: 'Road',
  vessel: 'Sea',
  sea: 'Sea'
}

const germinalTemperatureOptions = ['Ambient', 'Chilled', 'Frozen']
const GERMINAL_QUANTITY_LABEL = 'Quantity (unit/pieces)'

const DESIGN_RELEASE_NOTIFICATION_REFERENCE = 'GBN-AG-26-7K8M2P'
const TESTING_NOTIFICATION_REFERENCE = 'GB.2026.7963913 - CHEDA'
const PROTOTYPE_NOTIFICATION_REFERENCE = DESIGN_RELEASE_NOTIFICATION_REFERENCE

// The extra commodities are included so their species can be looked up. Only
// the search in Design release 2.1, Testing 3 and Testing 4 offers them (see getSearchCommodities).
const allCommodities = commodities.concat(germinalProductCommodities, testing3LiveCommodities)

function isDesignRelease21SessionData (sessionData) {
  return Boolean(sessionData && sessionData._isDesignRelease21Version)
}

function normaliseNotificationType (value) {
  const type = String(value || '').trim()

  if (
    type === 'live-animals' ||
    type === 'germinal-products' ||
    type === 'plants-for-planting' ||
    type === 'potatoes' ||
    type === 'wood-products' ||
    type === 'products-of-animal-origin' ||
    type === 'high-risk-food' ||
    type === 'plants'
  ) {
    return type
  }

  const label = type.toLowerCase()

  if (label === 'live animals') {
    return 'live-animals'
  }

  if (label === 'germinal products') {
    return 'germinal-products'
  }

  if (label === 'plants for planting') {
    return 'plants-for-planting'
  }

  if (label === 'potatoes (seed and ware)' || label === 'potatoes') {
    return 'potatoes'
  }

  if (label === 'wood products') {
    return 'wood-products'
  }

  if (label === 'products of animal origin or animal by-products') {
    return 'products-of-animal-origin'
  }

  if (label === 'high-risk food or feed of non-animal origin') {
    return 'high-risk-food'
  }

  if (label === 'plants, plant products or other objects') {
    return 'plants'
  }

  return ''
}

const NOTIFICATION_TYPE_OPTIONS = [
  { value: 'live-animals', text: 'Live animals' },
  { value: 'germinal-products', text: 'Germinal products (semen, ova, embryos)' },
  { value: 'plants-for-planting', text: 'Plants for planting' },
  { value: 'potatoes', text: 'Potatoes (seed and ware)' },
  { value: 'wood-products', text: 'Wood products' }
]

function buildNotificationTypeItems (selectedValue = '') {
  return NOTIFICATION_TYPE_OPTIONS.map((option) => ({
    ...option,
    checked: selectedValue === option.value
  }))
}

function validateNotificationType (value) {
  const notificationType = normaliseNotificationType(value)

  if (notificationType) {
    return {
      notificationType,
      errors: {},
      errorList: []
    }
  }

  return {
    notificationType: '',
    errors: {
      notificationType: { text: 'Select what you are importing' }
    },
    errorList: [{
      text: 'Select what you are importing',
      href: '#notificationType'
    }]
  }
}

function commodityMatchesNotificationType (commodity, type) {
  if (!type) {
    return true
  }

  const isGerminal = isGerminalProductCommodity(commodity)

  if (type === 'germinal-products') {
    return isGerminal
  }

  if (type === 'live-animals') {
    return !isGerminal
  }

  return true
}

function speciesMatchesNotificationType (speciesId, type) {
  if (!type) {
    return true
  }

  const match = getSpeciesMatch(speciesId)

  return Boolean(match && commodityMatchesNotificationType(match.commodity, type))
}

function filterSpeciesIdsForNotificationType (speciesIds, type) {
  return (speciesIds || []).filter((speciesId) => speciesMatchesNotificationType(speciesId, type))
}

function getNotificationType (sessionData = {}) {
  const stored = normaliseNotificationType(sessionData.notificationType)

  if (stored) {
    return stored
  }

  if (hasGerminalProductsOnly(sessionData)) {
    return 'germinal-products'
  }

  const speciesIds = normalizeSelectedSpecies(sessionData.selectedSpecies)

  if (speciesIds.length && speciesIds.every((speciesId) => speciesMatchesNotificationType(speciesId, 'live-animals'))) {
    return 'live-animals'
  }

  return ''
}

function sortCommoditiesByName (list) {
  return list.slice().sort((a, b) => a.name.localeCompare(b.name, 'en', { sensitivity: 'base' }))
}

function getSearchCommodities (sessionData) {
  if (!isDesignRelease21SessionData(sessionData)) {
    return commodities
  }

  const type = getNotificationType(sessionData)

  if (type === 'germinal-products') {
    return sortCommoditiesByName(germinalProductCommodities)
  }

  if (type === 'live-animals') {
    return sortCommoditiesByName(hasJourneyUpdates(sessionData)
      ? commodities.concat(testing3LiveCommodities)
      : commodities)
  }

  return []
}

function getSearchCommonNamesUrl (sessionData) {
  if (isDesignRelease21SessionData(sessionData) && getNotificationType(sessionData) !== 'live-animals') {
    return undefined
  }

  return '/public/data/common-names-live.json'
}

function getCommodityById (commodityId) {
  return allCommodities.find((commodity) => commodity.id === commodityId)
}

function getCommodityByCode (commodityCode) {
  return allCommodities.find((commodity) => commodity.code === commodityCode)
}

function getCountryRegionPrefix (countryName) {
  if (!countryName) {
    return ''
  }

  return countryRegionPrefixes[countryName] || ''
}

function getRegionOfOriginCodeSuffix (sessionData) {
  if (sessionData.regionOfOriginCodeSuffix) {
    return String(sessionData.regionOfOriginCodeSuffix).trim()
  }

  const code = sessionData.regionOfOriginCode

  if (!code || typeof code !== 'string') {
    return ''
  }

  const separatorIndex = code.indexOf('-')

  if (separatorIndex === -1) {
    return code.trim()
  }

  return code.slice(separatorIndex + 1).trim()
}

function isTestingSessionData (sessionData) {
  return Boolean(sessionData && sessionData._isTestingVersion)
}

function isTesting3SessionData (sessionData) {
  return Boolean(sessionData && sessionData._isTesting3Version)
}

// The November 2026 updates (identification fields by commodity, removable
// addresses and transporter, blank-friendly templates, dashboard dates and
// Amend examples, address book uses) apply to Design release 2.1, Testing 3 and Testing 4.
// Those are the three versions that set the Design release 2.1 flag.
function hasJourneyUpdates (sessionData) {
  return Boolean(sessionData && sessionData._isDesignRelease21Version)
}

function isTesting4SessionData (sessionData) {
  return Boolean(sessionData && sessionData._isTesting4Version)
}

function isRound2TestingSessionData (sessionData) {
  return isTesting3SessionData(sessionData) || isTesting4SessionData(sessionData)
}

function isTesting2SessionData (sessionData) {
  return Boolean(sessionData && sessionData._isTesting2Version)
}

// Round 2 prototypes use "Health certificate" document wording.
function usesHealthCertificateWording (sessionData) {
  return isRound2TestingSessionData(sessionData)
}

function isDesignRelease21OnlySessionData (sessionData) {
  return isDesignRelease21SessionData(sessionData) &&
    !sessionData._isTesting2Version &&
    !isRound2TestingSessionData(sessionData)
}

function omitsContactAddressQuestion (sessionData) {
  return isRound2TestingSessionData(sessionData) ||
    isDesignRelease21OnlySessionData(sessionData) ||
    // Design release 1 (as built): the contact address step was de-scoped
    Boolean(sessionData && sessionData._isDesignRelease1BuiltVersion)
}

function getPrototypeNotificationReference (sessionData) {
  return isTestingSessionData(sessionData)
    ? TESTING_NOTIFICATION_REFERENCE
    : DESIGN_RELEASE_NOTIFICATION_REFERENCE
}

function isDesignReleaseNotificationReference (reference) {
  return /^GBN-[A-Z]{2}-\d{2}-[A-Z0-9]+$/i.test(String(reference || '').trim())
}

function isTestingNotificationReference (reference) {
  return /^GB\.\d{4}\.\d{7}\s*-\s*[A-Z0-9]+$/i.test(String(reference || '').trim())
}

function ensurePrototypeNotificationReference (sessionData) {
  const value = String(sessionData.notificationReference || '').trim()

  if (isTestingSessionData(sessionData)) {
    if (!value || !isTestingNotificationReference(value)) {
      sessionData.notificationReference = TESTING_NOTIFICATION_REFERENCE
    }
    return
  }

  if (isRound2TestingSessionData(sessionData)) {
    if (!value || !isTestingNotificationReference(value)) {
      sessionData.notificationReference = generateTesting3NotificationReference(sessionData)
    }
    return
  }

  if (!value || !isDesignReleaseNotificationReference(value)) {
    sessionData.notificationReference = generateDesignReleaseNotificationReference(sessionData)
  }
}

function toTesting3DashboardReference (reference, index = 0) {
  const value = String(reference || '').trim()

  if (isTestingNotificationReference(value)) {
    return value
  }

  const sequence = Number(DRAFT_NOTIFICATION_SEQUENCE) + index
  const type = /^GBN-GP-/i.test(value) ? 'CHEDP' : 'CHEDA'

  return formatNotificationReference(sequence, DRAFT_NOTIFICATION_YEAR, type)
}

function toDesignReleaseDashboardReference (reference, index = 0, sessionData = {}) {
  if (isRound2TestingSessionData(sessionData)) {
    return toTesting3DashboardReference(reference, index)
  }

  const value = String(reference || '').trim()

  if (isDesignReleaseNotificationReference(value)) {
    return value
  }

  const match = value.match(/^GB\.(\d{4})\.(\d{7})\s*-\s*[A-Z0-9]+$/i)

  if (match && match[2] === '7963913') {
    return DESIGN_RELEASE_NOTIFICATION_REFERENCE
  }

  if (index === 0) {
    return DESIGN_RELEASE_NOTIFICATION_REFERENCE
  }

  const sequence = match ? Number(match[2]) : (7963913 + index)
  const code = sequence.toString(36).toUpperCase().padStart(6, '0').slice(-6)

  return `GBN-AG-26-${code}`
}

function resetNotificationJourneySession (sessionData) {
  const addressBookAddedAddresses = sessionData.addressBookAddedAddresses
  const draftNotifications = sessionData.draftNotifications
  const deletedNotificationReferences = sessionData.deletedNotificationReferences
  const submittedNotifications = sessionData.submittedNotifications
  const savedTemplates = sessionData.savedTemplates
  const deletedTemplateIds = sessionData.deletedTemplateIds
  const testingSession = sessionData._testing
  const designRelease21Session = sessionData._designRelease21
  const testing2Session = sessionData._testing2
  const testing3Session = sessionData._testing3
  const testing4Session = sessionData._testing4
  const entrySession = sessionData._entry
  const crossJourneySession = sessionData._crossJourney
  const designRelease1BuiltSession = sessionData._designRelease1Built

  Object.keys(sessionData).forEach((key) => {
    delete sessionData[key]
  })

  if (addressBookAddedAddresses && addressBookAddedAddresses.length) {
    sessionData.addressBookAddedAddresses = addressBookAddedAddresses
  }

  if (draftNotifications && draftNotifications.length) {
    sessionData.draftNotifications = draftNotifications
  }

  if (deletedNotificationReferences && deletedNotificationReferences.length) {
    sessionData.deletedNotificationReferences = deletedNotificationReferences
  }

  if (submittedNotifications && submittedNotifications.length) {
    sessionData.submittedNotifications = submittedNotifications
  }

  if (savedTemplates && savedTemplates.length) {
    sessionData.savedTemplates = savedTemplates
  }

  if (deletedTemplateIds && deletedTemplateIds.length) {
    sessionData.deletedTemplateIds = deletedTemplateIds
  }

  if (testingSession && typeof testingSession === 'object') {
    sessionData._testing = testingSession
  }

  if (designRelease21Session && typeof designRelease21Session === 'object') {
    sessionData._designRelease21 = designRelease21Session
  }

  if (testing2Session && typeof testing2Session === 'object') {
    sessionData._testing2 = testing2Session
  }

  if (testing3Session && typeof testing3Session === 'object') {
    sessionData._testing3 = testing3Session
  }

  if (testing4Session && typeof testing4Session === 'object') {
    sessionData._testing4 = testing4Session
  }

  if (entrySession && typeof entrySession === 'object') {
    sessionData._entry = entrySession
  }

  if (crossJourneySession && typeof crossJourneySession === 'object') {
    sessionData._crossJourney = crossJourneySession
  }

  if (designRelease1BuiltSession && typeof designRelease1BuiltSession === 'object') {
    sessionData._designRelease1Built = designRelease1BuiltSession
  }
}

function seedPrototypeSessionForReasonForImport (sessionData) {
  sessionData.countryOfOrigin = 'France'
  sessionData.regionOfOriginRequired = 'No'
  sessionData.commodityId = 'cattle'
  sessionData.commodityCode = '0102'
  sessionData.commodityName = 'Cattle'
  sessionData.selectedSpecies = ['cattle-bison-bison']
  sessionData.commoditySelections = [{
    type: 'species',
    commodityId: 'cattle',
    commodityCode: '0102',
    speciesId: 'cattle-bison-bison'
  }]
  sessionData.numberOfAnimals = {
    'cattle-bison-bison': '5'
  }
  sessionData.certificationPurpose = 'Slaughter'
  sessionData.unweanedAnimals = 'No'
  ensurePrototypeNotificationReference(sessionData)
}

function hasOriginDetails (sessionData) {
  const countryOfOrigin = (sessionData.countryOfOrigin || '').trim()
  const regionOfOriginRequired = (sessionData.regionOfOriginRequired || '').trim()

  if (!countryOfOrigin || !regionOfOriginRequired) {
    return false
  }

  if (regionOfOriginRequired === 'Yes') {
    return Boolean(getRegionOfOriginCodeSuffix(sessionData))
  }

  return regionOfOriginRequired === 'No'
}

function validateOriginOfImport ({
  countryOfOrigin,
  regionOfOriginRequired,
  regionOfOriginCodeSuffix
}) {
  const errors = {}
  const errorList = []

  if (regionOfOriginRequired === 'Yes' && !regionOfOriginCodeSuffix) {
    errors.regionOfOriginCodeSuffix = { text: 'Enter the region of origin code' }
    errorList.push({
      text: 'Enter the region of origin code',
      href: '#region-of-origin-code-suffix'
    })
  }

  return { errors, errorList }
}

function redirectIfNoOrigin (req, res) {
  return false
}

function isFromHub (req) {
  return req.query.from === 'hub' || (req.body && req.body.from === 'hub')
}

function isFromReview (req) {
  return req.query.from === 'review' || (req.body && req.body.from === 'review')
}

function isFromTemplateReview (req) {
  return req.query.from === 'template-review' ||
    (req.body && req.body.from === 'template-review')
}

function isEditingTemplateFromReview (sessionData) {
  return Boolean(sessionData && sessionData.isEditingTemplateFromReview)
}

function getTemplateReviewReturnPath (sessionData = {}) {
  const templateId = sessionData.editingTemplateId || sessionData.templateId

  return templateId ? `/templates/${templateId}` : '/templates'
}

function clearTemplateReviewEditState (sessionData) {
  delete sessionData.isEditingTemplateFromReview
  delete sessionData.editingTemplateId
}

function saveAndReturnToTemplateReview (sessionData) {
  const editingTemplateId = sessionData.editingTemplateId || sessionData.templateId || null

  if (editingTemplateId) {
    sessionData.templateId = editingTemplateId
  }

  const savedTemplate = saveTemplateFromSession(sessionData)
  const templateId = editingTemplateId || savedTemplate.id
  const templateTitle = savedTemplate.title || sessionData.templateName || 'Template'

  sessionData.templateReviewSuccessMessage = `${templateTitle} has been updated.`
  clearTemplateReviewEditState(sessionData)
  sessionData.isCreatingTemplate = false
  delete sessionData.templateName
  delete sessionData.templateId

  return `/templates/${templateId}`
}

function getJourneyBackLink (req, linearBackLink) {
  if (isFromTemplateReview(req) || isEditingTemplateFromReview(req.session.data)) {
    return getTemplateReviewReturnPath(req.session.data)
  }

  if (isFromHub(req)) {
    return '/notification-hub'
  }

  return linearBackLink
}

function normalizeSelectedSpecies (value) {
  if (Array.isArray(value)) {
    return value.filter(Boolean)
  }

  if (value && typeof value === 'object') {
    return Object.values(value).filter(Boolean)
  }

  if (typeof value === 'string') {
    const trimmed = value.trim()

    if (!trimmed) {
      return []
    }

    try {
      const parsed = JSON.parse(trimmed)

      if (Array.isArray(parsed)) {
        return parsed.filter(Boolean)
      }

      if (typeof parsed === 'string' && parsed) {
        return [parsed]
      }
    } catch (error) {
      return trimmed.split(',').map((item) => item.trim()).filter(Boolean)
    }
  }

  return []
}

function parseCommoditySelections (rawValue) {
  if (Array.isArray(rawValue)) {
    return rawValue
  }

  if (rawValue && typeof rawValue === 'object') {
    return Object.values(rawValue).filter(Boolean)
  }

  try {
    const parsed = JSON.parse(rawValue || '[]')

    return Array.isArray(parsed) ? parsed : []
  } catch (error) {
    return []
  }
}

function getInitialCommoditySelections (sessionData) {
  const type = getNotificationType(sessionData)
  let values = []

  const selections = sessionData.commoditySelections

  if (Array.isArray(selections) && selections.length > 0) {
    values = selections.map((selection) => {
      if (selection.type === 'species' && selection.speciesId) {
        return `species:${selection.speciesId}`
      }

      if (selection.commodityId) {
        return `commodity:${selection.commodityId}`
      }

      return null
    }).filter(Boolean)
  } else {
    const speciesIds = normalizeSelectedSpecies(sessionData.selectedSpecies)

    if (speciesIds.length > 0) {
      values = speciesIds.map((speciesId) => `species:${speciesId}`)
    } else if (sessionData.commodityId) {
      values = [`commodity:${sessionData.commodityId}`]
    }
  }

  if (!type) {
    return values
  }

  return values.filter((value) => {
    if (value.startsWith('species:')) {
      return speciesMatchesNotificationType(value.slice('species:'.length), type)
    }

    if (value.startsWith('commodity:')) {
      return commodityMatchesNotificationType(getCommodityById(value.slice('commodity:'.length)), type)
    }

    return false
  })
}

function syncCommoditySession (sessionData, commodity) {
  sessionData.selectedSpecies = normalizeSelectedSpecies(sessionData.selectedSpecies)
  sessionData.commodityId = commodity.id
  sessionData.commodityCode = commodity.code
  sessionData.commodityName = commodity.name

  if (commodity.code === '01061900') {
    sessionData.unweanedAnimals = null
  }
}

function getSpeciesMatch (speciesId) {
  for (const commodity of allCommodities) {
    const species = commodity.species.find((item) => item.id === speciesId)

    if (species) {
      return { commodity, species }
    }
  }

  return null
}

function getSelectedCommodityIdsFromSpecies (sessionData) {
  const commodityIds = []

  normalizeSelectedSpecies(sessionData.selectedSpecies).forEach((speciesId) => {
    const match = getSpeciesMatch(speciesId)

    if (match && !commodityIds.includes(match.commodity.id)) {
      commodityIds.push(match.commodity.id)
    }
  })

  return commodityIds
}

function getSelectedCommodityCodesFromSpecies (sessionData) {
  const commodityCodes = []

  normalizeSelectedSpecies(sessionData.selectedSpecies).forEach((speciesId) => {
    const match = getSpeciesMatch(speciesId)

    if (match && !commodityCodes.includes(match.commodity.code)) {
      commodityCodes.push(match.commodity.code)
    }
  })

  return commodityCodes
}

function updatePrimaryCommoditySessionFields (sessionData) {
  const commodityIds = getSelectedCommodityIdsFromSpecies(sessionData)
  const primaryCommodity = commodityIds.length ? getCommodityById(commodityIds[0]) : null

  if (primaryCommodity) {
    sessionData.commodityId = primaryCommodity.id
    sessionData.commodityCode = primaryCommodity.code
    sessionData.commodityName = primaryCommodity.name
  } else {
    sessionData.commodityId = null
    sessionData.commodityCode = null
    sessionData.commodityName = null
  }

  const commodityCodes = getSelectedCommodityCodesFromSpecies(sessionData)

  if (commodityCodes.length > 0 && commodityCodes.every((code) => code === '01061900')) {
    sessionData.unweanedAnimals = null
  }
}

function applySpeciesSelectionToSession (sessionData, speciesIds) {
  const validSpeciesIds = normalizeSelectedSpecies(speciesIds)
    .filter((speciesId) => Boolean(getSpeciesMatch(speciesId)))

  sessionData.selectedSpecies = validSpeciesIds
  sessionData.commoditySelections = buildSpeciesSelectionRecords(validSpeciesIds)
  updatePrimaryCommoditySessionFields(sessionData)

  return validSpeciesIds.length > 0
}

function getSelectedCommoditySummary (sessionData) {
  const commodity = getCommodityById(sessionData.commodityId)

  if (!commodity) {
    return null
  }

  return {
    code: commodity.code,
    name: commodity.name,
    text: `${commodity.code} (${commodity.name})`
  }
}

function getSpeciesCommonName ({ commodity, species }) {
  return species.commonName || commodity.name
}

// Pass sessionData to get the label the updated versions show, which leads
// with the common name: "African sacred ibis (Threskiornis aethiopicus)".
function getSelectedSpeciesLabels (speciesIds, sessionData = null) {
  return speciesIds
    .map((speciesId) => {
      const match = getSpeciesMatch(speciesId)

      if (!match) {
        return null
      }

      if (sessionData && match.species.label) {
        return getIdentificationSpeciesLabel(match, sessionData)
      }

      return match.species.label || match.species.commonName || ''
    })
    .filter(Boolean)
}

function isOtherLiveMammalsCommodityCode (commodity) {
  return commodity && commodity.code === '01061900'
}

function toTitleCaseLabel (value) {
  return value
    .split(/\s+/)
    .filter(Boolean)
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1).toLowerCase())
    .join(' ')
}

function formatSpeciesDisplayTitle ({ commodity, species }) {
  const commonName = getSpeciesCommonName({ commodity, species })
  const latinName = species.label

  return `${commodity.code} (${commonName} - ${latinName})`
}

function buildSpeciesSelectionRecords (speciesIds) {
  return speciesIds
    .map((speciesId) => {
      const match = getSpeciesMatch(speciesId)

      if (!match) {
        return null
      }

      return {
        type: 'species',
        commodityId: match.commodity.id,
        commodityCode: match.commodity.code,
        speciesId
      }
    })
    .filter(Boolean)
}

function removeSpeciesFromSession (sessionData, speciesId) {
  const speciesIds = normalizeSelectedSpecies(sessionData.selectedSpecies)
    .filter((id) => id !== speciesId)

  sessionData.selectedSpecies = speciesIds
  sessionData.commoditySelections = buildSpeciesSelectionRecords(speciesIds)

  if (sessionData.numberOfAnimals && sessionData.numberOfAnimals[speciesId] != null) {
    delete sessionData.numberOfAnimals[speciesId]
  }

  if (sessionData.numberOfPackages && sessionData.numberOfPackages[speciesId] != null) {
    delete sessionData.numberOfPackages[speciesId]
  }

  if (sessionData.germinalPackages && sessionData.germinalPackages[speciesId] != null) {
    delete sessionData.germinalPackages[speciesId]
  }

  if (sessionData.netWeight && sessionData.netWeight[speciesId] != null) {
    delete sessionData.netWeight[speciesId]
  }

  if (sessionData.packageType && sessionData.packageType[speciesId] != null) {
    delete sessionData.packageType[speciesId]
  }

  if (speciesIds.length === 0) {
    sessionData.commodityId = null
    sessionData.commodityCode = null
    sessionData.commodityName = null
    return
  }

  updatePrimaryCommoditySessionFields(sessionData)
}

function removeCommodityFromSession (sessionData, commodityId) {
  const speciesIds = normalizeSelectedSpecies(sessionData.selectedSpecies)
  const remainingSpeciesIds = speciesIds.filter((speciesId) => {
    const match = getSpeciesMatch(speciesId)

    return match && match.commodity.id !== commodityId
  })

  speciesIds
    .filter((speciesId) => !remainingSpeciesIds.includes(speciesId))
    .forEach((speciesId) => {
      if (sessionData.numberOfAnimals && sessionData.numberOfAnimals[speciesId] != null) {
        delete sessionData.numberOfAnimals[speciesId]
      }

      if (sessionData.numberOfPackages && sessionData.numberOfPackages[speciesId] != null) {
        delete sessionData.numberOfPackages[speciesId]
      }

      if (sessionData.germinalPackages && sessionData.germinalPackages[speciesId] != null) {
        delete sessionData.germinalPackages[speciesId]
      }

      if (sessionData.netWeight && sessionData.netWeight[speciesId] != null) {
        delete sessionData.netWeight[speciesId]
      }

      if (sessionData.packageType && sessionData.packageType[speciesId] != null) {
        delete sessionData.packageType[speciesId]
      }
    })

  sessionData.selectedSpecies = remainingSpeciesIds
  sessionData.commoditySelections = buildSpeciesSelectionRecords(remainingSpeciesIds)

  if (remainingSpeciesIds.length === 0) {
    sessionData.commodityId = null
    sessionData.commodityCode = null
    sessionData.commodityName = null
    return
  }

  updatePrimaryCommoditySessionFields(sessionData)
}

function getPackagingFields (commodity) {
  if (!commodity || !Array.isArray(commodity.packagingFields) || !commodity.packagingFields.length) {
    return []
  }

  return commodity.packagingFields
}

function isGerminalProductCommodity (commodity) {
  return Boolean(commodity && commodity.isGerminalProduct)
}

function commodityRequiresPackaging (commodity) {
  return getPackagingFields(commodity).length > 0
}

function formatCommodityGroupHeading (commodity) {
  return `${commodity.name} (${commodity.code})`
}

function getSelectedCommodityRows (sessionData) {
  const numberOfAnimals = sessionData.numberOfAnimals || {}
  const numberOfPackages = sessionData.numberOfPackages || {}
  const rows = []

  getSelectedCommodityIdsFromSpecies(sessionData).forEach((commodityId) => {
    const commodity = getCommodityById(commodityId)

    if (!commodity) {
      return
    }

    const speciesIds = normalizeSelectedSpecies(sessionData.selectedSpecies)
      .filter((speciesId) => {
        const match = getSpeciesMatch(speciesId)

        return match && match.commodity.id === commodityId
      })
    const speciesLabels = getSelectedSpeciesLabels(speciesIds, sessionData)

    if (isOtherLiveMammalsCommodityCode(commodity)) {
      speciesIds.forEach((speciesId) => {
        const match = getSpeciesMatch(speciesId)

        if (!match) {
          return
        }

        rows.push({
          commodityId: commodity.id,
          speciesId,
          code: commodity.code,
          // The updated versions head this column "Commodity", so it holds the
          // commodity and the species column carries the common name
          name: hasJourneyUpdates(sessionData) ? commodity.name : getSpeciesCommonName(match),
          species: getSelectedSpeciesLabels([speciesId], hasJourneyUpdates(sessionData) ? sessionData : null),
          numberOfAnimals: numberOfAnimals[speciesId] != null ? String(numberOfAnimals[speciesId]) : '',
          quantityLabel: 'Number of animals',
          isGerminalProduct: false,
          removeBy: 'species'
        })
      })

      return
    }

    if (isGerminalProductCommodity(commodity)) {
      const totalPackages = speciesIds.reduce((sum, speciesId) => {
        return sum + (Number(numberOfPackages[speciesId]) || 0)
      }, 0)

      rows.push({
        commodityId: commodity.id,
        speciesId: null,
        code: commodity.code,
        name: commodity.name,
        species: speciesLabels,
        numberOfAnimals: totalPackages > 0 ? String(totalPackages) : '',
        quantityLabel: GERMINAL_QUANTITY_LABEL,
        isGerminalProduct: true,
        removeBy: 'commodity'
      })

      return
    }

    const totalAnimals = speciesIds.reduce((sum, speciesId) => {
      return sum + (Number(numberOfAnimals[speciesId]) || 0)
    }, 0)

    rows.push({
      commodityId: commodity.id,
      speciesId: null,
      code: commodity.code,
      name: commodity.name,
      species: speciesLabels,
      numberOfAnimals: totalAnimals > 0 ? String(totalAnimals) : '',
      quantityLabel: 'Number of animals',
      isGerminalProduct: false,
      removeBy: 'commodity'
    })
  })

  return rows
}

function buildSpeciesConsignmentEntry (sessionData, speciesId, match) {
  const { species, commodity } = match
  const numberOfAnimals = sessionData.numberOfAnimals || {}
  const numberOfPackages = sessionData.numberOfPackages || {}
  const netWeight = sessionData.netWeight || {}
  // Germinal products: numberOfPackages holds "Quantity (unit/pieces)" and
  // germinalPackages holds "Number of packages"
  const germinalPackages = sessionData.germinalPackages || {}
  const packagingFields = getPackagingFields(commodity)
  const isGerminalProduct = isGerminalProductCommodity(commodity)

  return {
    speciesId,
    commodityId: commodity.id,
    commodityCode: commodity.code,
    commodityName: commodity.name,
    commonName: getSpeciesCommonName({ commodity, species }),
    heading: formatSpeciesDisplayTitle({ commodity, species }),
    speciesName: getIdentificationSpeciesLabel(match, sessionData),
    isGerminalProduct,
    numberOfAnimals: numberOfAnimals[speciesId] != null ? String(numberOfAnimals[speciesId]) : '',
    netWeight: netWeight[speciesId] != null ? String(netWeight[speciesId]) : '',
    numberOfPackages: numberOfPackages[speciesId] != null ? String(numberOfPackages[speciesId]) : '',
    germinalPackages: germinalPackages[speciesId] != null ? String(germinalPackages[speciesId]) : '',
    showPackaging: !isGerminalProduct && packagingFields.length > 0,
    packagingFields: packagingFields.map((field) => ({
      id: `${field.id}-${speciesId}`,
      name: `numberOfPackages[${speciesId}]`,
      label: field.label,
      hint: field.hint,
      value: numberOfPackages[speciesId] != null ? String(numberOfPackages[speciesId]) : '',
      errorMessage: sessionData.errors && sessionData.errors[`numberOfPackages-${speciesId}`]
        ? sessionData.errors[`numberOfPackages-${speciesId}`]
        : null
    }))
  }
}

function getConsignmentCommodityGroups (sessionData) {
  return getSelectedCommodityIdsFromSpecies(sessionData)
    .map((commodityId) => {
      const commodity = getCommodityById(commodityId)

      if (!commodity) {
        return null
      }

      const speciesEntries = normalizeSelectedSpecies(sessionData.selectedSpecies)
        .map((speciesId) => {
          const match = getSpeciesMatch(speciesId)

          if (!match || match.commodity.id !== commodityId) {
            return null
          }

          return buildSpeciesConsignmentEntry(sessionData, speciesId, match)
        })
        .filter(Boolean)

      if (!speciesEntries.length) {
        return null
      }

      return {
        commodityId,
        heading: formatCommodityGroupHeading(commodity),
        isGerminalProduct: isGerminalProductCommodity(commodity),
        speciesEntries
      }
    })
    .filter(Boolean)
}

function getConsignmentSpeciesEntries (sessionData) {
  return normalizeSelectedSpecies(sessionData.selectedSpecies)
    .map((speciesId) => {
      const match = getSpeciesMatch(speciesId)

      if (!match) {
        return null
      }

      return buildSpeciesConsignmentEntry(sessionData, speciesId, match)
    })
    .filter(Boolean)
}

function hasCommoditySelection (sessionData) {
  return normalizeSelectedSpecies(sessionData.selectedSpecies).length > 0
}

function validateCommoditySelection (selectedSpecies, commoditySelections) {
  const hasSelection = normalizeSelectedSpecies(selectedSpecies).length > 0 ||
    parseCommoditySelections(commoditySelections).length > 0

  if (hasSelection) {
    return { errors: {}, errorList: [] }
  }

  return {
    errors: {
      commoditySearch: { text: 'Select a commodity' }
    },
    errorList: [{
      text: 'Select a commodity',
      href: '#commodity-search'
    }]
  }
}

function redirectIfNoCommodity (req, res) {
  return false
}

function parseNumberOfAnimals (body, speciesIds) {
  const rawValues = body.numberOfAnimals && typeof body.numberOfAnimals === 'object'
    ? body.numberOfAnimals
    : {}
  const values = {}

  speciesIds.forEach((speciesId) => {
    const fieldName = `numberOfAnimals[${speciesId}]`
    const value = rawValues[speciesId] != null ? rawValues[speciesId] : body[fieldName]

    values[speciesId] = value != null ? String(value).trim() : ''
  })

  return values
}

function validateNumberOfAnimals (values, speciesIds) {
  const errors = {}
  const errorList = []

  speciesIds.forEach((speciesId) => {
    const match = getSpeciesMatch(speciesId)

    if (match && isGerminalProductCommodity(match.commodity)) {
      return
    }

    const value = values[speciesId]
    const errorId = `number-of-animals-${speciesId}`

    if (!value) {
      errors[`numberOfAnimals-${speciesId}`] = { text: 'Enter the number of animals' }
      errorList.push({
        text: 'Enter the number of animals',
        href: `#${errorId}`
      })
      return
    }

    if (!/^\d+$/.test(value) || Number(value) < 1) {
      errors[`numberOfAnimals-${speciesId}`] = { text: 'Enter a whole number greater than 0' }
      errorList.push({
        text: 'Enter a whole number greater than 0',
        href: `#${errorId}`
      })
    }
  })

  return { errors, errorList }
}

function parseNumberOfPackages (body, speciesIds) {
  const rawValues = body.numberOfPackages && typeof body.numberOfPackages === 'object'
    ? body.numberOfPackages
    : {}
  const values = {}

  speciesIds.forEach((speciesId) => {
    const fieldName = `numberOfPackages[${speciesId}]`
    const value = rawValues[speciesId] != null ? rawValues[speciesId] : body[fieldName]

    values[speciesId] = value != null ? String(value).trim() : ''
  })

  return values
}

// "Number of packages" for germinal products. Optional, like the live animals
// field, but a value that is entered must be a whole number greater than 0.
function parseGerminalPackages (body, speciesIds) {
  const rawValues = body.germinalPackages && typeof body.germinalPackages === 'object'
    ? body.germinalPackages
    : {}
  const values = {}

  speciesIds.forEach((speciesId) => {
    const match = getSpeciesMatch(speciesId)

    if (!match || !isGerminalProductCommodity(match.commodity)) {
      return
    }

    const value = rawValues[speciesId] != null ? rawValues[speciesId] : body[`germinalPackages[${speciesId}]`]

    values[speciesId] = value != null ? String(value).trim() : ''
  })

  return values
}

function validateGerminalPackages (values) {
  const errors = {}
  const errorList = []

  Object.keys(values).forEach((speciesId) => {
    const value = values[speciesId]

    if (value && (!/^\d+$/.test(value) || Number(value) < 1)) {
      errors[`germinalPackages-${speciesId}`] = { text: 'Number of packages must be a whole number greater than 0' }
      errorList.push({
        text: 'Number of packages must be a whole number greater than 0',
        href: `#number-of-packages-${speciesId}`
      })
    }
  })

  return { errors, errorList }
}

function getTotalGerminalPackageCount (sessionData) {
  return Object.values(sessionData.germinalPackages || {}).reduce((total, value) => {
    const count = Number(value)

    return Number.isFinite(count) && count > 0 ? total + count : total
  }, 0)
}

function parseNetWeight (body, speciesIds) {
  const rawValues = body.netWeight && typeof body.netWeight === 'object'
    ? body.netWeight
    : {}
  const values = {}

  speciesIds.forEach((speciesId) => {
    const fieldName = `netWeight[${speciesId}]`
    const value = rawValues[speciesId] != null ? rawValues[speciesId] : body[fieldName]

    values[speciesId] = value != null ? String(value).trim() : ''
  })

  return values
}

function validateNumberOfPackages (values, speciesIds) {
  const errors = {}
  const errorList = []

  speciesIds.forEach((speciesId) => {
    const match = getSpeciesMatch(speciesId)

    if (!match || !isGerminalProductCommodity(match.commodity)) {
      return
    }

    const value = values[speciesId]
    const errorId = `quantity-${speciesId}`

    if (!value) {
      errors[`numberOfPackages-${speciesId}`] = { text: 'Enter the quantity' }
      errorList.push({
        text: 'Enter the quantity',
        href: `#${errorId}`
      })
      return
    }

    if (!/^\d+$/.test(value) || Number(value) < 1) {
      errors[`numberOfPackages-${speciesId}`] = { text: 'Enter a whole number greater than 0' }
      errorList.push({
        text: 'Enter a whole number greater than 0',
        href: `#${errorId}`
      })
    }
  })

  return { errors, errorList }
}

function getGrossWeightValue (sessionData) {
  const direct = String(sessionData && sessionData.grossWeight != null ? sessionData.grossWeight : '').trim()

  if (direct) {
    return direct
  }

  const netWeight = sessionData && sessionData.netWeight

  if (typeof netWeight === 'string') {
    return netWeight.trim()
  }

  if (netWeight && typeof netWeight === 'object') {
    const values = Object.values(netWeight)
      .map((value) => String(value || '').trim())
      .filter(Boolean)

    if (values.length) {
      return values[0]
    }
  }

  return ''
}

function isValidGrossWeight (value) {
  return /^\d+(\.\d+)?$/.test(value) && Number(value) > 0
}

function parseGrossWeight (body) {
  return body && body.grossWeight != null ? String(body.grossWeight).trim() : ''
}

function showsGerminalGrossWeightField (sessionData) {
  return hasGerminalProductsOnly(sessionData)
}

function validateGrossWeight (value, sessionData) {
  const errors = {}
  const errorList = []

  if (!showsGerminalGrossWeightField(sessionData)) {
    return { errors, errorList }
  }

  if (!value) {
    errors.grossWeight = { text: 'Enter the total gross weight' }
    errorList.push({
      text: 'Enter the total gross weight',
      href: '#gross-weight'
    })

    return { errors, errorList }
  }

  if (!isValidGrossWeight(value)) {
    errors.grossWeight = { text: 'Enter a number greater than 0' }
    errorList.push({
      text: 'Enter a number greater than 0',
      href: '#gross-weight'
    })
  }

  return { errors, errorList }
}

function validateStorageTemperature (value, sessionData) {
  const errors = {}
  const errorList = []

  if (!showsGerminalTemperatureQuestion(sessionData)) {
    return { errors, errorList }
  }

  if (!germinalTemperatureOptions.includes(value)) {
    errors.storageTemperature = { text: 'Select a temperature' }
    errorList.push({
      text: 'Select a temperature',
      href: '#storage-temperature'
    })
  }

  return { errors, errorList }
}

function buildRadioItems (options, selectedValue) {
  return options.map((option) => ({
    value: option,
    text: option,
    checked: selectedValue === option
  }))
}

const CONTACT_ADDRESS_RETURN_ID = 'contact-address'

function mapAddressBookEntryToContactAddress (entry) {
  const mapped = mapAddressBookEntryToConsignmentAddress(entry)

  return {
    id: mapped.id,
    name: mapped.name,
    addressLines: mapped.addressLines,
    country: mapped.country,
    email: mapped.email,
    telephone: mapped.telephone
  }
}

function getContactAddresses (sessionData = {}) {
  const addedAddressBookIds = new Set(
    (sessionData.addressBookAddedAddresses || []).map((address) => address.id)
  )
  const addressBookAddresses = getAddressBookAddresses(sessionData)
    .filter((address) =>
      addedAddressBookIds.has(address.id) &&
      getAddressTypeValues(address).some((type) =>
        type === 'branch-address' || type === 'contact'
      )
    )
    .map(mapAddressBookEntryToContactAddress)

  return dedupeAddressesById([
    ...(sessionData.contactAddedAddresses || []),
    ...addressBookAddresses,
    ...contactAddresses
  ])
}

function getContactAddressById (addressId, sessionData = {}) {
  return getContactAddresses(sessionData).find((address) => address.id === addressId)
}

function formatContactAddressForSession (address) {
  return [address.name, ...(address.addressLines || []), address.country].join('\n')
}

function hasContactAddress (sessionData) {
  return Boolean(
    sessionData.contactAddress &&
    sessionData.contactAddress.trim() &&
    getContactAddressById(sessionData.contactAddressId, sessionData)
  )
}

function syncContactAddressSession (sessionData, address) {
  sessionData.contactAddress = formatContactAddressForSession(address)
  sessionData.contactAddressId = address.id
}

function clearContactAddressSession (sessionData) {
  sessionData.contactAddress = null
  sessionData.contactAddressId = null
}

function buildContactAddressItems (sessionData, selectedId) {
  return getContactAddresses(sessionData).map((address) => ({
    value: address.id,
    text: address.name,
    hint: {
      text: address.addressLines.join(', ')
    },
    checked: selectedId === address.id
  }))
}

function formatContactAddressForSearch (address) {
  return [
    address.name,
    ...(address.addressLines || []),
    address.country
  ].join(' ').toLowerCase()
}

function buildContactAddressResults (searchQuery = '', sessionData = {}, returnPath = '/contact-address-for-consignment') {
  const addresses = getContactAddresses(sessionData)
  const query = searchQuery.trim().toLowerCase()
  const filtered = query
    ? addresses.filter((address) => formatContactAddressForSearch(address).includes(query))
    : addresses

  return {
    addresses: filtered.map((address) => ({
      ...address,
      searchText: formatContactAddressForSearch(address),
      viewHref: buildAddressViewHref(address.id, returnPath)
    })),
    visibleCount: filtered.length,
    totalCount: addresses.length
  }
}

function buildContactAddressFromManual (manualAddress) {
  const townPostcode = [
    manualAddress.townOrCity,
    manualAddress.county,
    manualAddress.postcode
  ].filter(Boolean).join(', ')
  const addressLines = [
    manualAddress.addressLine1,
    manualAddress.addressLine2,
    townPostcode
  ].filter(Boolean)

  return {
    id: `contact-added-${Date.now()}`,
    name: manualAddress.nameOrOrganisation,
    addressLines,
    country: manualAddress.country
  }
}

function setAddressBookContactReturn (sessionData) {
  sessionData.addressBookContactReturn = {
    path: '/contact-address-for-consignment'
  }
  sessionData.addressBookAddressType = 'branch-address'

  return true
}

function getAddressBookContactReturn (sessionData) {
  return sessionData.addressBookContactReturn || null
}

function clearAddressBookContactReturn (sessionData) {
  delete sessionData.addressBookContactReturn
}

function validateContactAddress (addressId, sessionData = {}) {
  const address = getContactAddressById(addressId, sessionData)

  if (address) {
    return { errors: {}, errorList: [], address }
  }

  return {
    errors: {
      contactAddressId: { text: 'Select a contact address' }
    },
    errorList: [{
      text: 'Select a contact address',
      href: '#contact-address'
    }],
    address: null
  }
}

function getUnweanedOptions (sessionData) {
  const commodityCodes = getSelectedCommodityCodesFromSpecies(sessionData)

  if (!commodityCodes.length) {
    const commodityCode = sessionData.commodityCode ||
      (getCommodityById(sessionData.commodityId) || {}).code

    if (commodityCode) {
      commodityCodes.push(commodityCode)
    }
  }

  if (commodityCodes.length > 0 && commodityCodes.every((code) => code === '01061900')) {
    return []
  }

  const hasUnweanedCommodity = commodityCodes.some((code) => {
    const commodity = getCommodityByCode(code)

    return commodity && Array.isArray(commodity.unweanedOptions) && commodity.unweanedOptions.length > 0
  })

  if (!hasUnweanedCommodity) {
    return []
  }

  return ['Yes', 'No']
}

function getAdditionalAnimalDetailsConfig (sessionData) {
  const unweanedOptions = getUnweanedOptions(sessionData)
  const isGerminalOnly = hasGerminalProductsOnly(sessionData)

  return {
    showCertificationPurposeQuestion: !isGerminalOnly,
    showUnweanedQuestion: unweanedOptions.length > 0,
    certificationPurposeOptions,
    unweanedOptions
  }
}

function requiresAdditionalAnimalDetailsPage (sessionData) {
  const config = getAdditionalAnimalDetailsConfig(sessionData)

  return config.showCertificationPurposeQuestion || config.showUnweanedQuestion
}

function showsGerminalTemperatureQuestion (sessionData) {
  return hasGerminalProductsOnly(sessionData)
}

function hasConsignmentDetails (sessionData) {
  const speciesIds = normalizeSelectedSpecies(sessionData.selectedSpecies)

  if (!speciesIds.length) {
    return false
  }

  const speciesComplete = speciesIds.every((speciesId) => {
    const match = getSpeciesMatch(speciesId)

    if (!match) {
      return false
    }

    if (isGerminalProductCommodity(match.commodity)) {
      const numberOfPackages = String((sessionData.numberOfPackages || {})[speciesId] || '').trim()

      return /^\d+$/.test(numberOfPackages) && Number(numberOfPackages) >= 1
    }

    const animalCount = (sessionData.numberOfAnimals || {})[speciesId]

    return animalCount && /^\d+$/.test(String(animalCount)) && Number(animalCount) >= 1
  })

  if (!speciesComplete) {
    return false
  }

  if (showsGerminalTemperatureQuestion(sessionData)) {
    return germinalTemperatureOptions.includes(sessionData.storageTemperature)
  }

  return true
}

function hasGrossWeightComplete (sessionData) {
  if (!showsGerminalGrossWeightField(sessionData)) {
    return true
  }

  return isValidGrossWeight(getGrossWeightValue(sessionData))
}

function redirectIfNoConsignmentDetails (req, res) {
  return false
}

function hasAdditionalAnimalDetailsComplete (sessionData) {
  if (!requiresAdditionalAnimalDetailsPage(sessionData)) {
    return true
  }

  const config = getAdditionalAnimalDetailsConfig(sessionData)

  if (config.showCertificationPurposeQuestion) {
    if (!certificationPurposeOptions.includes(sessionData.certificationPurpose)) {
      return false
    }
  }

  if (config.showUnweanedQuestion) {
    if (!config.unweanedOptions.includes(sessionData.unweanedAnimals)) {
      return false
    }
  }

  return true
}

function redirectIfNoAdditionalAnimalDetails (req, res) {
  return false
}

function redirectIfNoAnimalIdentifiers (req, res) {
  return false
}

function getJourneySteps (sessionData) {
  const steps = [
    '/origin-of-the-import',
    '/what-are-you-importing',
    '/reason-for-import',
    '/consignment-details'
  ]

  if (showsGerminalGrossWeightField(sessionData)) {
    steps.push('/consignment-gross-weight')
  }

  if (hasAnimalIdentifiersRequired(sessionData)) {
    steps.push('/animal-identification-details')
  }

  if (requiresAdditionalAnimalDetailsPage(sessionData)) {
    steps.push('/additional-animal-details')
  }

  steps.push('/arrival-details')

  if (requiresTransitCountries(sessionData)) {
    steps.push('/transit-countries')
  }

  steps.push('/transporter')

  if (!isDesignRelease21TemplateCreate(sessionData)) {
    steps.push('/upload-documents')
  }

  steps.push('/roles-and-addresses')

  if (!omitsContactAddressQuestion(sessionData)) {
    steps.push('/contact-address-for-consignment')
  }

  steps.push('/review-notification')

  if (!isDesignRelease21TemplateCreate(sessionData)) {
    steps.push('/declaration')
  }

  return steps
}

function getNextJourneyPath (currentPath, sessionData, options = {}) {
  const path = (currentPath || '').split('?')[0]
  const steps = getJourneySteps(sessionData)
  const currentIndex = steps.indexOf(path)

  if (currentIndex === -1) {
    return options.fallback || '/notification-hub'
  }

  if (path === '/roles-and-addresses' && hasAllNotificationHubSectionsComplete(sessionData)) {
    return '/notification-hub'
  }

  if (currentIndex >= steps.length - 1) {
    return options.fallback || '/notification-hub'
  }

  return steps[currentIndex + 1]
}

function isAmendingNotification (sessionData) {
  return String(sessionData && sessionData.notificationStatus || '').trim() === 'Amend'
}

function getJourneyFormAction (req) {
  return String((req.body && req.body.action) || '').trim()
}

function isJourneySoftSaveAction (action) {
  return action === 'hub' || action === 'review'
}

function getJourneySaveRedirect (action, continuePath, sessionData) {
  if (sessionData && isEditingTemplateFromReview(sessionData)) {
    return saveAndReturnToTemplateReview(sessionData)
  }

  if (sessionData) {
    persistDraftNotification(sessionData)
  }

  if (action === 'review') {
    return '/review-notification'
  }

  if (action === 'hub') {
    return '/notification-hub'
  }

  return continuePath
}

function getSectionContinueRedirect (req, linearPath) {
  if (isFromTemplateReview(req) || isEditingTemplateFromReview(req.session.data)) {
    return saveAndReturnToTemplateReview(req.session.data)
  }

  if (isFromHub(req)) {
    return '/notification-hub'
  }

  if (isFromReview(req)) {
    return '/review-notification'
  }

  return linearPath
}

function getPostConsignmentDetailsPath (sessionData) {
  return getNextJourneyPath('/consignment-details', sessionData)
}

function getGrossWeightPageBackLink () {
  return '/consignment-details'
}

function getAnimalIdentificationBackLink (sessionData) {
  if (showsGerminalGrossWeightField(sessionData)) {
    return '/consignment-gross-weight'
  }

  return '/consignment-details'
}

function getAdditionalAnimalDetailsBackLink (sessionData) {
  if (hasAnimalIdentifiersRequired(sessionData)) {
    return '/animal-identification-details'
  }

  if (showsGerminalGrossWeightField(sessionData)) {
    return '/consignment-gross-weight'
  }

  return '/consignment-details'
}

function usesGerminalImportOptions (sessionData) {
  return isDesignRelease21SessionData(sessionData) && hasGerminalProductsOnly(sessionData)
}

function getImportReasonsForSession (sessionData) {
  if (!usesGerminalImportOptions(sessionData)) {
    return importReasons
  }

  return importReasons
    .filter((reason) => reason.forGerminalProducts)
    .map((reason) => ({
      ...reason,
      hint: reason.germinalHint || reason.hint
    }))
}

function getInternalMarketPurposesForSession (sessionData) {
  if (!usesGerminalImportOptions(sessionData)) {
    return internalMarketPurposes
  }

  return internalMarketPurposes
    .filter((purpose) => purpose.forGerminalProducts)
    .map((purpose) => ({
      ...purpose,
      hint: purpose.germinalHint || purpose.hint
    }))
}

function getImportReasonValuesForSession (sessionData) {
  return getImportReasonsForSession(sessionData).map((reason) => reason.value)
}

function getInternalMarketPurposeValuesForSession (sessionData) {
  return getInternalMarketPurposesForSession(sessionData).map((purpose) => purpose.value)
}

function hasImportReasonComplete (sessionData) {
  const allowedImportReasonValues = getImportReasonValuesForSession(sessionData)
  const allowedInternalMarketPurposeValues = getInternalMarketPurposeValuesForSession(sessionData)

  if (!allowedImportReasonValues.includes(sessionData.importReason)) {
    return false
  }

  if (sessionData.importReason === 'Internal market') {
    return allowedInternalMarketPurposeValues.includes(sessionData.internalMarketPurpose)
  }

  if (sessionData.importReason === 'Transhipment or onward travel') {
    return countryLabels.includes(sessionData.transhipmentDestinationCountry)
  }

  if (sessionData.importReason === 'Transit') {
    return isValidExitBorderControlPost(sessionData.transitExitBorderControlPost) &&
      countryLabels.includes(sessionData.transitDestinationCountry)
  }

  if (sessionData.importReason === 'Temporary admission horses') {
    return Boolean(parseArrivalDisplayDate(sessionData.temporaryAdmissionExitDate)) &&
      isValidExitBorderControlPost(sessionData.temporaryAdmissionPortOfExit)
  }

  return true
}

function validateImportReasonProceed ({
  sessionData,
  importReason,
  internalMarketPurpose,
  transhipmentDestinationCountry,
  transitExitBorderControlPost,
  transitDestinationCountry,
  temporaryAdmissionExitDate,
  temporaryAdmissionPortOfExit
}) {
  const errors = {}
  const errorList = []
  const allowedImportReasonValues = getImportReasonValuesForSession(sessionData)
  const allowedInternalMarketPurposeValues = getInternalMarketPurposeValuesForSession(sessionData)

  // Soft validation: a main reason is optional to proceed, but once selected
  // any further information required for that reason must be completed.
  if (!allowedImportReasonValues.includes(importReason)) {
    return { errors, errorList }
  }

  if (importReason === 'Internal market' &&
    !allowedInternalMarketPurposeValues.includes(internalMarketPurpose)) {
    errors.internalMarketPurpose = { text: 'Select a purpose in the internal market' }
    errorList.push({
      text: 'Select a purpose in the internal market',
      href: '#internal-market-purpose'
    })
  }

  if (importReason === 'Transhipment or onward travel' &&
    !countryLabels.includes(transhipmentDestinationCountry)) {
    errors.transhipmentDestinationCountry = { text: 'Select a destination country' }
    errorList.push({
      text: 'Select a destination country',
      href: '#transhipment-destination-country'
    })
  }

  if (importReason === 'Transit') {
    if (!isValidExitBorderControlPost(transitExitBorderControlPost)) {
      errors.transitExitBorderControlPost = { text: 'Select a port of exit' }
      errorList.push({
        text: 'Select a port of exit',
        href: '#transit-exit-border-control-post'
      })
    }

    if (!countryLabels.includes(transitDestinationCountry)) {
      errors.transitDestinationCountry = { text: 'Select a destination country' }
      errorList.push({
        text: 'Select a destination country',
        href: '#transit-destination-country'
      })
    }
  }

  if (importReason === 'Temporary admission horses') {
    if (!parseArrivalDisplayDate(temporaryAdmissionExitDate)) {
      errors.temporaryAdmissionExitDate = {
        text: temporaryAdmissionExitDate ? 'Enter a real date' : 'Enter an exit date'
      }
      errorList.push({
        text: errors.temporaryAdmissionExitDate.text,
        href: '#temporary-admission-exit-date'
      })
    }

    if (!isValidExitBorderControlPost(temporaryAdmissionPortOfExit)) {
      errors.temporaryAdmissionPortOfExit = { text: 'Select a port of exit' }
      errorList.push({
        text: 'Select a port of exit',
        href: '#temporary-admission-port-of-exit'
      })
    }
  }

  return { errors, errorList }
}

function redirectIfNoImportReason (req, res) {
  return false
}

function getAnimalIdentifiers (sessionData) {
  if (!sessionData.animalIdentifiers || typeof sessionData.animalIdentifiers !== 'object') {
    return {}
  }

  return sessionData.animalIdentifiers
}

// Design release 2.1, Testing 3 and Testing 4 have their own
// identification fields for live animals. Returns
// { perAnimal, fields }, or null when the version, commodity or species is not covered.
function getTesting3IdentificationForSpecies (speciesId, sessionData) {
  if (!hasJourneyUpdates(sessionData)) {
    return null
  }

  const match = getSpeciesMatch(speciesId)

  if (!match || isGerminalProductCommodity(match.commodity)) {
    return null
  }

  return getTesting3Identification(match.commodity, match.species)
}

// Flocks and batches need one set of identification details per species,
// not one per animal.
function isPerSpeciesIdentificationEntry (speciesId, sessionData) {
  const testing3Identification = getTesting3IdentificationForSpecies(speciesId, sessionData)

  return Boolean(testing3Identification && !testing3Identification.perAnimal)
}

function getIdentifierFieldsForSpecies (speciesId, sessionData) {
  const match = getSpeciesMatch(speciesId)

  if (!match) {
    return []
  }

  const testing3Identification = getTesting3IdentificationForSpecies(speciesId, sessionData)

  if (testing3Identification) {
    return testing3Identification.fields
  }

  const codeIdentifiers = getIdentifiersForCommodityCode(match.commodity.code)

  if (codeIdentifiers.length) {
    return codeIdentifiers
  }

  return Array.isArray(match.commodity.identifiers) ? match.commodity.identifiers : []
}

function getIdentificationEntryCount (sessionData, speciesId) {
  const match = getSpeciesMatch(speciesId)

  if (!match) {
    return 0
  }

  // Germinal products only need one set of identification details per species.
  if (isGerminalProductCommodity(match.commodity)) {
    return 1
  }

  const numberOfAnimals = Number((sessionData.numberOfAnimals || {})[speciesId]) || 0

  if (isPerSpeciesIdentificationEntry(speciesId, sessionData)) {
    return numberOfAnimals > 0 ? 1 : 0
  }

  return numberOfAnimals
}

function hasAnimalIdentifiersRequired (sessionData) {
  return normalizeSelectedSpecies(sessionData.selectedSpecies).some((speciesId) => {
    return getIdentifierFieldsForSpecies(speciesId, sessionData).length > 0
  })
}

function hasMultipleSpeciesSelected (sessionData) {
  return normalizeSelectedSpecies(sessionData.selectedSpecies).length > 1
}

function isGerminalIdentifierSpecies (speciesId) {
  const match = getSpeciesMatch(speciesId)

  return Boolean(match && isGerminalProductCommodity(match.commodity))
}

function hasSavedGerminalIdentifierEntry (sessionData, speciesId) {
  const total = getIdentificationEntryCount(sessionData, speciesId)
  const animals = getAnimalIdentifiers(sessionData)[speciesId] || []

  return total >= 1 && animals.length >= total
}

function hasAtLeastOneAnimalIdentifierForSpecies (sessionData, speciesId) {
  const fields = getIdentifierFieldsForSpecies(speciesId, sessionData)

  if (!fields.length) {
    return true
  }

  if (isGerminalIdentifierSpecies(speciesId)) {
    return hasSavedGerminalIdentifierEntry(sessionData, speciesId)
  }

  const animals = getAnimalIdentifiers(sessionData)[speciesId] || []

  return animals.some((animal) => isAnimalIdentifierEntryComplete(animal, fields))
}

function requiresAnimalIdentifiersForSubmit (sessionData) {
  return hasMultipleSpeciesSelected(sessionData) && hasAnimalIdentifiersRequired(sessionData)
}

function hasMinimumAnimalIdentifiersForSubmit (sessionData) {
  if (!requiresAnimalIdentifiersForSubmit(sessionData)) {
    return true
  }

  // Multiple species: at least one complete identifier entry per species.
  return normalizeSelectedSpecies(sessionData.selectedSpecies).every((speciesId) => {
    return hasAtLeastOneAnimalIdentifierForSpecies(sessionData, speciesId)
  })
}

function hasIdentifierFieldValue (animal, field) {
  const value = animal ? animal[field.id] : null

  return value != null && String(value).trim() !== ''
}

// Fields flagged countsAsIdentifier need at least one of them
// entered. Without that flag, every field must be entered.
function getRequiredOneOfIdentifierFields (fields) {
  return fields.filter((field) => field.countsAsIdentifier)
}

function isAnimalIdentifierEntryComplete (animal, fields) {
  const requiredOneOfFields = getRequiredOneOfIdentifierFields(fields)

  if (requiredOneOfFields.length) {
    return requiredOneOfFields.some((field) => hasIdentifierFieldValue(animal, field))
  }

  return fields.every((field) => hasIdentifierFieldValue(animal, field))
}

function lowerCaseFirstLetter (text) {
  return text.charAt(0).toLowerCase() + text.slice(1)
}

function getMissingIdentifierError (fields, values, speciesId) {
  const requiredOneOfFields = getRequiredOneOfIdentifierFields(fields)

  if (!requiredOneOfFields.length || isAnimalIdentifierEntryComplete(values, fields)) {
    return null
  }

  return {
    key: `identifier-${speciesId}-${requiredOneOfFields[0].id}`,
    text: requiredOneOfFields.length > 1
      ? 'Enter at least one identifier'
      : `Enter a ${lowerCaseFirstLetter(requiredOneOfFields[0].label)}`
  }
}

// The saved animals table only shows by-commodity fields that have been used,
// so a long field list does not turn into a long row of empty columns.
function getSavedAnimalTableFields (fields, speciesSaved) {
  if (!fields.some((field) => field.group)) {
    return fields
  }

  const usedFields = fields.filter((field) => {
    return speciesSaved.some((animal) => hasIdentifierFieldValue(animal, field))
  })

  return usedFields.length ? usedFields : getRequiredOneOfIdentifierFields(fields)
}

function hasAnimalIdentifiersComplete (sessionData) {
  const speciesIds = normalizeSelectedSpecies(sessionData.selectedSpecies)
  const saved = getAnimalIdentifiers(sessionData)

  return speciesIds.every((speciesId) => {
    const fields = getIdentifierFieldsForSpecies(speciesId, sessionData)
    const total = getIdentificationEntryCount(sessionData, speciesId)

    if (fields.length === 0) {
      return true
    }

    if (!total) {
      return false
    }

    if (isGerminalIdentifierSpecies(speciesId)) {
      return hasSavedGerminalIdentifierEntry(sessionData, speciesId)
    }

    const speciesSaved = saved[speciesId] || []

    if (speciesSaved.length < total) {
      return false
    }

    return speciesSaved.every((animal) => isAnimalIdentifierEntryComplete(animal, fields))
  })
}

// The species name on the commodity details and identification details pages.
// The updated versions lead with the common name, for example "African sacred ibis (Threskiornis
// aethiopicus)". It is left out when there is none, or when it would only
// repeat the commodity name above it or the Latin name.
function getIdentificationSpeciesLabel (match, sessionData) {
  const latinName = match.species.label
  const commonName = String(match.species.commonName || '').trim()

  if (!hasJourneyUpdates(sessionData) || !commonName) {
    return latinName
  }

  const repeats = [match.commodity.name, latinName].some((text) => {
    return String(text || '').trim().toLowerCase() === commonName.toLowerCase()
  })

  return repeats ? latinName : `${commonName} (${latinName})`
}

function getSpeciesIdentificationState (sessionData, speciesId) {
  const match = getSpeciesMatch(speciesId)

  if (!match) {
    return null
  }

  const fields = getIdentifierFieldsForSpecies(speciesId, sessionData)

  if (fields.length === 0) {
    return null
  }

  const total = getIdentificationEntryCount(sessionData, speciesId)

  if (!total) {
    return null
  }

  const speciesLabel = getIdentificationSpeciesLabel(match, sessionData)
  const isGerminalProduct = isGerminalProductCommodity(match.commodity)
  const isPerSpeciesEntry = isPerSpeciesIdentificationEntry(speciesId, sessionData)
  const isSingleEntryForm = isGerminalProduct || isPerSpeciesEntry
  const saved = getAnimalIdentifiers(sessionData)
  const speciesSaved = saved[speciesId] || []
  let activeAnimal = null

  for (let index = 0; index < total; index++) {
    const animal = speciesSaved[index] || {}

    if (!isAnimalIdentifierEntryComplete(animal, fields)) {
      activeAnimal = {
        animalNumber: index + 1,
        identifierValues: animal,
        headingText: isSingleEntryForm
          ? `Enter details for ${speciesLabel}`
          : `Enter details for ${speciesLabel} ${index + 1} of ${total}`
      }
      break
    }
  }

  // Germinal products, flocks and batches use a single editable form, not the
  // multi-animal save flow.
  if (isSingleEntryForm && !activeAnimal) {
    activeAnimal = {
      animalNumber: 1,
      identifierValues: speciesSaved[0] || {},
      headingText: `Enter details for ${speciesLabel}`
    }
  }

  const savedFields = getSavedAnimalTableFields(fields, speciesSaved)
  const panelContext = {
    speciesId,
    speciesLabel,
    identifierFields: savedFields,
    isSingleEntry: isPerSpeciesEntry
  }
  const savedAnimals = isGerminalProduct
    ? []
    : getSavedAnimalsForSpecies(sessionData, panelContext)
  const completeSavedAnimals = savedAnimals.filter((animal) => {
    return isAnimalIdentifierEntryComplete(speciesSaved[animal.index] || {}, fields)
  })

  return {
    speciesId,
    speciesLabel,
    identifierFields: fields,
    totalAnimals: total,
    isGerminalProduct,
    panelHeaderText: speciesLabel,
    changeCountLabel: isGerminalProduct ? 'Change number of commodities' : 'Change number of animals',
    savedFields,
    // Shown wherever the commodity has identifier fields, even if it has only one
    identifierHint: fields.some((field) => field.group === 'identifier')
      ? 'Enter at least one identifier.'
      : null,
    isComplete: isSingleEntryForm ? false : !activeAnimal,
    activeAnimal,
    savedAnimals: isPerSpeciesEntry ? [] : completeSavedAnimals,
    savedAnimalsTable: isGerminalProduct ? null : buildSavedAnimalsTable(panelContext, completeSavedAnimals)
  }
}

function buildAnimalIdentificationCommodityGroups (sessionData, locals = {}) {
  const panels = buildAnimalIdentificationSpeciesPanels(sessionData, locals)
  const groups = []
  const groupMap = new Map()

  panels.forEach((panel) => {
    const match = getSpeciesMatch(panel.speciesId)

    if (!match) {
      return
    }

    const commodityId = match.commodity.id

    if (!groupMap.has(commodityId)) {
      const group = {
        commodityId,
        heading: formatCommodityGroupHeading(match.commodity),
        speciesPanels: []
      }

      groupMap.set(commodityId, group)
      groups.push(group)
    }

    groupMap.get(commodityId).speciesPanels.push(panel)
  })

  return groups
}

function getRemainingAnimalIdentifierCountForSpecies (sessionData, speciesId) {
  const fields = getIdentifierFieldsForSpecies(speciesId, sessionData)

  if (fields.length === 0) {
    return 0
  }

  const total = getIdentificationEntryCount(sessionData, speciesId)
  const speciesSaved = getAnimalIdentifiers(sessionData)[speciesId] || []
  let remaining = 0

  for (let index = 0; index < total; index++) {
    if (!isAnimalIdentifierEntryComplete(speciesSaved[index] || {}, fields)) {
      remaining++
    }
  }

  return remaining
}

function buildAnimalIdentificationSpeciesPanels (sessionData, locals = {}) {
  const speciesIds = normalizeSelectedSpecies(sessionData.selectedSpecies)

  return speciesIds
    .map((speciesId) => {
      const panel = getSpeciesIdentificationState(sessionData, speciesId)

      if (!panel) {
        return null
      }

      if (locals.errorSpeciesId === speciesId && panel.activeAnimal && locals.identifierValues) {
        panel.activeAnimal = {
          ...panel.activeAnimal,
          identifierValues: locals.identifierValues
        }
      }

      if (panel.activeAnimal) {
        const remainingForSpecies = getRemainingAnimalIdentifierCountForSpecies(sessionData, speciesId)

        if (panel.totalAnimals <= 1) {
          panel.showSaveButton = false
          panel.saveButtonText = null
        } else {
          panel.showSaveButton = true
          panel.saveButtonText = remainingForSpecies === 1
            ? 'Save and finish'
            : 'Save and add another'
        }
      }

      return panel
    })
    .filter(Boolean)
}

function saveActiveAnimalIdentifiersFromBody (sessionData, body, options = {}) {
  const onlySingleAnimalSpecies = Boolean(options.onlySingleAnimalSpecies)
  const speciesIds = normalizeSelectedSpecies(sessionData.selectedSpecies)
  const errors = {}
  const errorList = []
  let firstErrorSpeciesId = null
  let firstErrorValues = null

  speciesIds.forEach((speciesId) => {
    const panel = getSpeciesIdentificationState(sessionData, speciesId)

    if (!panel || !panel.activeAnimal) {
      return
    }

    if (onlySingleAnimalSpecies && panel.totalAnimals > 1) {
      return
    }

    const rawIdentifiers = body.identifiers &&
      typeof body.identifiers === 'object' &&
      body.identifiers[speciesId] &&
      typeof body.identifiers[speciesId] === 'object'
      ? body.identifiers[speciesId]
      : {}
    const validation = validateAnimalIdentifiers(
      panel.identifierFields,
      rawIdentifiers,
      speciesId
    )
    const values = validation.values

    Object.assign(errors, validation.errors)
    errorList.push(...validation.errorList)

    if (!firstErrorSpeciesId && validation.errorList.length) {
      firstErrorSpeciesId = speciesId
      firstErrorValues = values
    }

    if (!sessionData.animalIdentifiers || typeof sessionData.animalIdentifiers !== 'object') {
      sessionData.animalIdentifiers = {}
    }

    if (!Array.isArray(sessionData.animalIdentifiers[speciesId])) {
      sessionData.animalIdentifiers[speciesId] = []
    }

    const saveIndex = panel.activeAnimal.animalNumber - 1
    const speciesSaved = sessionData.animalIdentifiers[speciesId]

    if (speciesSaved.length === saveIndex) {
      speciesSaved.push(values)
    } else {
      speciesSaved[saveIndex] = values
    }
  })

  return { errors, errorList, firstErrorSpeciesId, firstErrorValues }
}

function looksLikeDdMmYyyyDate (value) {
  return /^\d{1,2}\/\d{1,2}\/\d{4}$/.test(String(value || '').trim())
}

function getIdentifierFieldError (field, value) {
  if (field.maxLength && value.length > field.maxLength) {
    return `${field.label} must be ${field.maxLength} characters or less`
  }

  if (field.type !== 'date') {
    return null
  }

  if (!looksLikeDdMmYyyyDate(value)) {
    return `Enter a ${field.label.toLowerCase()} in the format DD/MM/YYYY`
  }

  if (!parseArrivalDisplayDate(value)) {
    return `${field.label} must be a real date`
  }

  return null
}

function validateAnimalIdentifiers (identifierFields, rawIdentifiers, speciesId = '') {
  const errors = {}
  const errorList = []
  const values = {}

  identifierFields.forEach((field) => {
    const value = rawIdentifiers && rawIdentifiers[field.id] != null
      ? String(rawIdentifiers[field.id]).trim()
      : ''

    // A selection that is not in the list is treated as no selection.
    if (field.type === 'select' && !(field.options || []).includes(value)) {
      values[field.id] = ''
      return
    }

    values[field.id] = value

    if (!value) {
      return
    }

    const text = getIdentifierFieldError(field, value)

    if (!text) {
      return
    }

    const errorId = `identifier-${speciesId}-${field.id}`
    const errorKey = `identifier-${speciesId}-${field.id}`

    errors[errorKey] = { text }
    errorList.push({
      text,
      href: `#${errorId}`
    })
  })

  return { errors, errorList, values }
}

function getSavedAnimalsForSpecies (sessionData, context) {
  const saved = getAnimalIdentifiers(sessionData)
  const animals = saved[context.speciesId] || []

  return animals.map((animal, index) => ({
    index,
    label: context.isSingleEntry
      ? context.speciesLabel
      : `${context.speciesLabel} ${index + 1}`,
    identifierValues: context.identifierFields.map((field) => ({
      id: field.id,
      value: animal[field.id] || ''
    }))
  }))
}

function buildSavedAnimalsTable (context, savedAnimals) {
  if (!savedAnimals.length) {
    return null
  }

  return {
    head: [
      { text: 'Animal' },
      ...context.identifierFields.map((field) => ({ text: field.label })),
      { text: '', format: 'numeric' }
    ],
    rows: savedAnimals.map((animal) => [
      { text: animal.label },
      ...animal.identifierValues.map((item) => ({ text: item.value })),
      {
        html: `<button type="submit" name="action" value="remove:${context.speciesId}:${animal.index}" class="govuk-link app-animal-identification-table__remove-button">Remove</button>`
      }
    ])
  }
}

function removeSavedAnimal (sessionData, speciesId, removeIndex) {
  if (!sessionData.animalIdentifiers || typeof sessionData.animalIdentifiers !== 'object') {
    return
  }

  const saved = sessionData.animalIdentifiers[speciesId]

  if (!Array.isArray(saved) || !Number.isInteger(removeIndex) || removeIndex < 0 || removeIndex >= saved.length) {
    return
  }

  saved.splice(removeIndex, 1)

  if (saved.length === 0) {
    delete sessionData.animalIdentifiers[speciesId]
  }
}

function getUkAirportDisplayOptions () {
  return ukAirports.map((airport) => `${airport.name} - ${airport.code}`)
}

function isValidPortOfEntry (portOfEntry) {
  const normalised = (portOfEntry || '').trim().toLowerCase()

  // Accept "London Heathrow - LHR" (as chosen from the list) or the name on
  // its own (as stored on draft notifications opened from the dashboard).
  return getUkAirportDisplayOptions().some((option) => option.toLowerCase() === normalised) ||
    ukAirports.some((airport) => airport.name.toLowerCase() === normalised)
}

function isValidExitBorderControlPost (exitBorderControlPost) {
  const normalised = (exitBorderControlPost || '').trim().toLowerCase()

  return exitBorderControlPosts.some((option) => option.toLowerCase() === normalised)
}

function normaliseMeansOfTransport (value) {
  const trimmed = String(value || '').trim()

  if (!trimmed) {
    return ''
  }

  if (meansOfTransportOptions.includes(trimmed)) {
    return trimmed
  }

  return MEANS_OF_TRANSPORT_ALIASES[trimmed.toLowerCase()] || ''
}

function buildMeansOfTransportItems (selectedValue) {
  const normalisedValue = normaliseMeansOfTransport(selectedValue)

  return [
    {
      value: '',
      text: 'Select one',
      selected: !normalisedValue
    },
    ...meansOfTransportOptions.map((option) => ({
      value: option,
      text: option,
      selected: normalisedValue === option
    }))
  ]
}

function hasArrivalDetailsComplete (sessionData) {
  const arrivalDateAtPort = parseArrivalDisplayDate(sessionData.arrivalDateAtPort)
  const dateComplete = isDesignRelease21TemplateCreate(sessionData) || Boolean(
    arrivalDateAtPort &&
    isArrivalDateWithinAllowedRange(sessionData.arrivalDateAtPort)
  )

  return Boolean(
    dateComplete &&
    sessionData.portOfEntry &&
    sessionData.portOfEntry.trim() &&
    isValidPortOfEntry(sessionData.portOfEntry) &&
    sessionData.meansOfTransport &&
    Boolean(normaliseMeansOfTransport(sessionData.meansOfTransport)) &&
    sessionData.transportIdentification &&
    sessionData.transportIdentification.trim() &&
    sessionData.transportDocumentReference &&
    sessionData.transportDocumentReference.trim()
  )
}

function saveArrivalDetailsToSession (sessionData, values) {
  sessionData.arrivalDateAtPort = isDesignRelease21TemplateCreate(sessionData)
    ? null
    : (values.arrivalDateAtPort || null)
  sessionData.portOfEntry = values.portOfEntry || null
  sessionData.meansOfTransport = normaliseMeansOfTransport(values.meansOfTransport) || null
  sessionData.transportIdentification = values.transportIdentification || null
  sessionData.transportDocumentReference = values.transportDocumentReference || null

  if (!requiresTransitCountries(values)) {
    sessionData.transitCountries = null
  }
}

function requiresTransitCountries (sessionData) {
  const meansOfTransport = typeof sessionData === 'string'
    ? sessionData
    : sessionData.meansOfTransport

  return TRANSIT_MEANS_OF_TRANSPORT.includes(normaliseMeansOfTransport(meansOfTransport))
}

function normalizeTransitCountries (value) {
  if (!value) {
    return []
  }

  if (Array.isArray(value)) {
    return value.filter(Boolean)
  }

  if (typeof value === 'string') {
    try {
      const parsed = JSON.parse(value)

      return Array.isArray(parsed) ? parsed.filter(Boolean) : []
    } catch (error) {
      return []
    }
  }

  return []
}

function hasTransitCountriesComplete (sessionData) {
  // Transit countries are optional — any saved list (including empty) is acceptable.
  return true
}

function hasTransitCountriesSelected (sessionData) {
  return normalizeTransitCountries(sessionData && sessionData.transitCountries).length > 0
}

function saveTransitCountriesToSession (sessionData, countries) {
  sessionData.transitCountries = normalizeTransitCountries(countries)
}

function parseTransitCountriesBody (body) {
  return normalizeTransitCountries(body.transitCountries)
}

function renderTransitCountriesPage (req, res) {
  const sessionData = req.session.data
  const transitCountries = normalizeTransitCountries(sessionData.transitCountries)
  const backLink = isFromHub(req) ? '/notification-hub' : '/arrival-details'

  return res.render('transit-countries', {
    backLink,
    fromHub: isFromHub(req),
    notificationReference: sessionData.notificationReference || PROTOTYPE_NOTIFICATION_REFERENCE,
    countriesJson: JSON.stringify(countryOptions),
    transitCountriesJson: JSON.stringify(transitCountries),
    transitCountries,
    data: sessionData
  })
}

function renderContactAddressPage (req, res, locals = {}) {
  const sessionData = req.session.data
  const selectedAddressId = locals.selectedAddressId != null
    ? locals.selectedAddressId
    : sessionData.contactAddressId || ''
  const fromTemplateReview = isFromTemplateReview(req) || isEditingTemplateFromReview(sessionData)

  return res.render('contact-address-for-consignment', {
    backLink: getJourneyBackLink(
      req,
      isFromReview(req) ? '/review-notification' : '/roles-and-addresses'
    ),
    fromHub: isFromHub(req),
    fromReview: isFromReview(req),
    fromTemplateReview,
    notificationReference: sessionData.notificationReference || PROTOTYPE_NOTIFICATION_REFERENCE,
    contactAddressItems: buildContactAddressItems(sessionData, selectedAddressId),
    selectedAddressId,
    addAddressHref: buildAddressBookHref(sessionData, '/add?from=contact-address'),
    successMessage: locals.successMessage != null
      ? locals.successMessage
      : sessionData.contactAddressSuccessMessage || null,
    data: sessionData,
    ...locals
  })
}

function formatConsignmentAddressForDisplay (address) {
  if (!address || !address.name) {
    return null
  }

  const addressLines = address.addressLines || []
  let lines = []

  if (addressLines.length > 1) {
    lines = [
      ...addressLines.slice(0, -1),
      `${addressLines[addressLines.length - 1]}, ${address.country}`
    ]
  } else if (addressLines.length === 1) {
    lines = [`${addressLines[0]}, ${address.country}`]
  } else if (address.country) {
    lines = [address.country]
  }

  return {
    name: address.name,
    lines
  }
}

function isPermanentAddressSpecies (speciesId) {
  const match = getSpeciesMatch(speciesId)

  return Boolean(match && match.commodity.requiresPermanentAddress)
}

function hasPermanentAddressRequiredSpecies (sessionData) {
  return getSelectedSpeciesIds(sessionData).some((speciesId) => isPermanentAddressSpecies(speciesId))
}

function getSessionConsignmentAddressSections (sessionData) {
  const commodityCodes = getSelectedCommodityCodesFromSpecies(sessionData)
  let sections

  if (commodityCodes.length) {
    sections = getActiveConsignmentAddressSectionsForCommodityCodes(commodityCodes)
  } else {
    sections = getActiveConsignmentAddressSections(sessionData.commodityCode || '')
  }

  if (!hasPermanentAddressRequiredSpecies(sessionData)) {
    sections = sections.filter((section) => section.id !== 'permanent-address')
  }

  if (getNotificationType(sessionData) === 'germinal-products') {
    sections = sections.filter((section) => section.id !== 'cph')
  }

  return sections.map((section) => ({
    ...section,
    hint: getConsignmentAddressSectionHint(section, sessionData)
  }))
}

function getConsignmentAddressSectionHint (section, sessionData) {
  if (getNotificationType(sessionData) === 'germinal-products' && section.germinalHint) {
    return section.germinalHint
  }

  return section.hint
}

function isConsignmentAddressSectionActive (sessionData, sectionId) {
  return getSessionConsignmentAddressSections(sessionData).some((section) => section.id === sectionId)
}

// The updated versions let the user remove an address or the CPH number, in a
// notification or a template. A template keeps what was removed blank, so the
// person using the template fills it in.
function canRemoveConsignmentAddresses (sessionData) {
  return hasJourneyUpdates(sessionData)
}

function getRemovableConsignmentAddressSection (sectionId) {
  return consignmentAddressSections.find((section) => {
    return section.id === sectionId && (section.isCph || section.isPermanentAddress || section.selectable)
  })
}

function removeConsignmentAddressFromSection (sessionData, sectionId) {
  const section = getRemovableConsignmentAddressSection(sectionId)

  if (!section || !canRemoveConsignmentAddresses(sessionData)) {
    return false
  }

  if (section.isCph) {
    sessionData[section.sessionCphKey] = null
  } else {
    sessionData[section.sessionAddressKey] = null
    sessionData[section.sessionAddressIdKey] = null
  }

  // The permanent address can also be "same as destination" or one per animal.
  if (section.isPermanentAddress) {
    sessionData.permanentAddressSameAsDestination = null
    sessionData.permanentAddressSummary = null
    sessionData.permanentAnimalAddresses = {}
  }

  return true
}

// The updated versions list the permanent address of every animal that needs one, in
// place of a single address or a "added for N animals" summary.
function buildPermanentAddressAnimalDisplayList (sessionData) {
  if (!hasJourneyUpdates(sessionData)) {
    return null
  }

  const saved = getPermanentAnimalAddresses(sessionData)
  const animals = buildPermanentAddressAnimalList(sessionData).map((animal) => ({
    label: animal.heading,
    address: formatConsignmentAddressForDisplay((saved[animal.key] || {}).address)
  }))

  return animals.some((animal) => animal.address) ? animals : null
}

function buildConsignmentAddressSections (sessionData) {
  const canRemove = canRemoveConsignmentAddresses(sessionData)

  return buildConsignmentAddressSectionStates(sessionData).map((sectionState) => {
    const animalAddresses = sectionState.isPermanentAddress
      ? buildPermanentAddressAnimalDisplayList(sessionData)
      : null
    const section = animalAddresses
      ? { ...sectionState, animalAddresses, changeHref: sectionState.changeHref || sectionState.href }
      : sectionState
    const hasValue = Boolean(
      section.selectedAddress ||
      section.selectedAddressSummary ||
      section.selectedCphNumber ||
      section.animalAddresses
    )

    if (!canRemove || !hasValue || !getRemovableConsignmentAddressSection(section.id)) {
      return section
    }

    return {
      ...section,
      removeAction: `remove-address:${section.id}`,
      removeText: section.isCph ? 'Remove CPH number' : `Remove ${section.heading.toLowerCase()}`
    }
  })
}

function buildConsignmentAddressSectionStates (sessionData) {
  const hasConsigneeAddress = Boolean(sessionData.consigneeAddress)
  const hasPlaceOfOriginAddress = Boolean(sessionData.placeOfOriginAddress)

  return getSessionConsignmentAddressSections(sessionData).map((section) => {
    if (section.isCph) {
      const cphNumber = (sessionData[section.sessionCphKey] || '').trim()

      if (cphNumber) {
        return {
          ...section,
          href: section.path,
          selectedCphNumber: cphNumber,
          changeHref: section.path
        }
      }

      return {
        ...section,
        href: section.path
      }
    }

    if (section.isPermanentAddress) {
      const href = sessionData.permanentAddressSameAsDestination === 'no'
        ? section.selectPath
        : section.path

      if (sessionData.permanentAddressSummary) {
        return {
          ...section,
          href,
          selectedAddressSummary: sessionData.permanentAddressSummary,
          changeHref: sessionData.permanentAddressSameAsDestination === 'no' ? section.selectPath : section.path
        }
      }

      const selectedAddress = formatConsignmentAddressForDisplay(sessionData[section.sessionAddressKey])

      if (selectedAddress) {
        return {
          ...section,
          href,
          selectedAddress,
          changeHref: sessionData.permanentAddressSameAsDestination === 'no' ? section.selectPath : section.path
        }
      }

      return {
        ...section,
        href: sessionData.permanentAddressSameAsDestination === 'no' ? section.selectPath : section.path
      }
    }

    if (!section.selectable) {
      return {
        ...section,
        href: section.path
      }
    }

    const selectedAddress = formatConsignmentAddressForDisplay(sessionData[section.sessionAddressKey])

    if (selectedAddress) {
      return {
        ...section,
        href: section.path,
        selectedAddress,
        changeHref: section.path
      }
    }

    if (section.canUseSameAsPlaceOfOrigin && hasPlaceOfOriginAddress) {
      return {
        ...section,
        href: section.path,
        showSameAsPlaceOfOrigin: true,
        sameAsPlaceOfOriginAction: `same-as-place-of-origin:${section.id}`
      }
    }

    if (section.canUseSameAsConsignee && hasConsigneeAddress) {
      return {
        ...section,
        href: section.path,
        showSameAsConsignee: true,
        sameAsConsigneeAction: `same-as-consignee:${section.id}`
      }
    }

    return {
      ...section,
      href: section.path
    }
  })
}

function copyPlaceOfOriginAddressToSection (sessionData, sectionId) {
  const section = consignmentAddressSections.find((item) => item.id === sectionId)

  if (!section || !section.canUseSameAsPlaceOfOrigin || !sessionData.placeOfOriginAddress) {
    return false
  }

  sessionData[section.sessionAddressIdKey] = sessionData.placeOfOriginAddressId
  sessionData[section.sessionAddressKey] = {
    name: sessionData.placeOfOriginAddress.name,
    addressLines: [...(sessionData.placeOfOriginAddress.addressLines || [])],
    country: sessionData.placeOfOriginAddress.country
  }

  return true
}

function copyConsigneeAddressToSection (sessionData, sectionId) {
  const section = consignmentAddressSections.find((item) => item.id === sectionId)

  if (!section || !section.canUseSameAsConsignee || !sessionData.consigneeAddress) {
    return false
  }

  sessionData[section.sessionAddressIdKey] = sessionData.consigneeAddressId
  sessionData[section.sessionAddressKey] = {
    name: sessionData.consigneeAddress.name,
    addressLines: [...(sessionData.consigneeAddress.addressLines || [])],
    country: sessionData.consigneeAddress.country
  }

  return true
}

function hasConsignmentAddressSectionComplete (sessionData, section) {
  if (section.isCph) {
    return Boolean((sessionData[section.sessionCphKey] || '').trim())
  }

  if (section.isPermanentAddress) {
    if (sessionData.permanentAddressSameAsDestination === 'yes') {
      return Boolean(sessionData[section.sessionAddressKey] && sessionData[section.sessionAddressKey].name)
    }

    if (sessionData.permanentAddressSameAsDestination === 'no') {
      return hasPermanentAddressAnimalsComplete(sessionData)
    }

    return false
  }

  if (!section.selectable) {
    return true
  }

  const address = sessionData[section.sessionAddressKey]
  return Boolean(address && address.name)
}

function hasConsignmentAddressesComplete (sessionData) {
  return getSessionConsignmentAddressSections(sessionData).every((section) =>
    hasConsignmentAddressSectionComplete(sessionData, section)
  )
}

function validateConsignmentAddressesComplete (sessionData) {
  const incompleteSections = getSessionConsignmentAddressSections(sessionData)
    .map((section, index) => ({ section, index: index + 1 }))
    .filter(({ section }) => !hasConsignmentAddressSectionComplete(sessionData, section))

  if (!incompleteSections.length) {
    return { errorList: [] }
  }

  return {
    errorList: incompleteSections.map(({ section, index }) => ({
      text: `Complete ${section.heading.toLowerCase()}`,
      href: `#address-section-${index}`
    }))
  }
}

function getSelectableConsignmentAddressSectionByPath (path) {
  return consignmentAddressSections.find((section) =>
    (section.selectable && section.path === path) ||
    (section.selectPath && section.selectPath === path)
  )
}

function formatAddressAsSingleLine (address) {
  if (!address || !address.name) {
    return ''
  }

  const parts = [address.name, ...(address.addressLines || [])]

  if (address.country) {
    parts.push(address.country)
  }

  return parts.join(', ')
}

function buildPermanentAddressRadioItems (sessionData, selectedValue) {
  const destinationHint = formatAddressAsSingleLine(sessionData.placeOfDestinationAddress)
  const yesItem = {
    value: 'yes',
    text: 'Yes',
    checked: selectedValue === 'yes'
  }

  if (destinationHint) {
    yesItem.hint = {
      text: destinationHint
    }
  }

  return [
    yesItem,
    {
      value: 'no',
      text: 'No',
      checked: selectedValue === 'no'
    }
  ]
}

function copyPlaceOfDestinationToPermanentAddress (sessionData) {
  if (!sessionData.placeOfDestinationAddress) {
    return false
  }

  sessionData.permanentAddressSameAsDestination = 'yes'
  sessionData.permanentAddressId = sessionData.placeOfDestinationAddressId
  sessionData.permanentAddress = {
    name: sessionData.placeOfDestinationAddress.name,
    addressLines: [...(sessionData.placeOfDestinationAddress.addressLines || [])],
    country: sessionData.placeOfDestinationAddress.country
  }

  return true
}

function validatePermanentAddressChoice (choice, sessionData) {
  return {
    errors: {},
    errorList: [],
    value: (choice || '').trim()
  }
}

function getPermanentAnimalAddresses (sessionData) {
  if (!sessionData.permanentAnimalAddresses || typeof sessionData.permanentAnimalAddresses !== 'object') {
    return {}
  }

  return sessionData.permanentAnimalAddresses
}

function getPermanentAddressReviewAnimalLabel (animal) {
  const match = getSpeciesMatch(animal.speciesId)

  if (!match) {
    return animal.heading
  }

  return `${getSpeciesCommonName(match)} ${animal.animalIndex + 1}`
}

function buildPermanentAddressReviewRows (sessionData) {
  const animals = buildPermanentAddressAnimalList(sessionData)
  const saved = getPermanentAnimalAddresses(sessionData)

  if (!animals.length) {
    return [{
      key: 'Address',
      value: formatAddressForReviewValue(sessionData.permanentAddress)
    }]
  }

  return animals.map((animal) => {
    const entry = saved[animal.key]
    const address = (entry && entry.address) || sessionData.permanentAddress

    return {
      key: getPermanentAddressReviewAnimalLabel(animal),
      value: formatAddressForReviewValue(address)
    }
  })
}

function getPermanentAddressAnimalLabel (match, animalNumber, sessionData) {
  // The updated versions lead with the common name, for example "Domestic dog (Canis familiaris) 1"
  if (hasJourneyUpdates(sessionData)) {
    return `${getSpeciesCommonName(match)} (${match.species.label}) ${animalNumber}`
  }

  return `${match.species.label} ${animalNumber}`
}

function getSelectedSpeciesIds (sessionData) {
  const speciesIds = normalizeSelectedSpecies(sessionData.selectedSpecies)

  if (speciesIds.length) {
    return speciesIds
  }

  return parseCommoditySelections(sessionData.commoditySelections)
    .filter((selection) => selection && selection.type === 'species' && selection.speciesId)
    .map((selection) => selection.speciesId)
}

function buildPermanentAddressAnimalList (sessionData) {
  const speciesIds = getSelectedSpeciesIds(sessionData)
  const savedIdentifiers = getAnimalIdentifiers(sessionData)
  const savedAddresses = getPermanentAnimalAddresses(sessionData)
  const animals = []

  speciesIds.forEach((speciesId) => {
    if (!isPermanentAddressSpecies(speciesId)) {
      return
    }

    const match = getSpeciesMatch(speciesId)

    if (!match) {
      return
    }

    const total = Number((sessionData.numberOfAnimals || {})[speciesId]) || 0
    const identifierFields = getIdentifierFieldsForSpecies(speciesId, sessionData)
    const speciesSaved = savedIdentifiers[speciesId] || []

    for (let index = 0; index < total; index++) {
      const animalKey = `${speciesId}:${index}`
      const animalData = speciesSaved[index] || {}
      const identifiers = identifierFields
        .map((field) => ({
          id: field.id,
          label: field.label,
          value: animalData[field.id] ? String(animalData[field.id]).trim() : ''
        }))
        .filter((item) => item.value)

      animals.push({
        key: animalKey,
        speciesId,
        animalIndex: index,
        heading: getPermanentAddressAnimalLabel(match, index + 1, sessionData),
        identifiers,
        savedChoice: savedAddresses[animalKey] ? savedAddresses[animalKey].choice : ''
      })
    }
  })

  return animals
}

function getPermanentAddressDetailsErrorPrefix (animalKey) {
  return `permanentAddressDetails-${animalKey.replace(/:/g, '-')}`
}

function getEmptyPermanentAddressFormValues () {
  return {
    name: '',
    addressLine1: '',
    addressLine2: '',
    townOrCity: '',
    county: '',
    postcode: '',
    email: '',
    phone: ''
  }
}

function getPermanentAddressFormValuesFromSession (sessionData, animalKey) {
  const entry = getPermanentAnimalAddresses(sessionData)[animalKey]

  if (!entry || !entry.address) {
    return getEmptyPermanentAddressFormValues()
  }

  const address = entry.address
  const lines = address.addressLines || []

  return {
    name: address.name || '',
    addressLine1: lines[0] || '',
    addressLine2: lines[1] || '',
    townOrCity: lines[2] || '',
    county: address.county || '',
    postcode: lines[3] || '',
    email: address.email || '',
    phone: address.phone || ''
  }
}

function parsePermanentAddressDetails (body) {
  const rawDetails = body.permanentAddressDetails

  if (!rawDetails || typeof rawDetails !== 'object') {
    return {}
  }

  return Object.fromEntries(
    Object.entries(rawDetails).map(([animalKey, fields]) => {
      const values = fields && typeof fields === 'object' ? fields : {}

      return [animalKey, {
        name: String(values.name || '').trim(),
        addressLine1: String(values.addressLine1 || '').trim(),
        addressLine2: String(values.addressLine2 || '').trim(),
        townOrCity: String(values.townOrCity || '').trim(),
        county: String(values.county || '').trim(),
        postcode: String(values.postcode || '').trim(),
        email: String(values.email || '').trim(),
        phone: String(values.phone || '').trim()
      }]
    })
  )
}

function buildAddressFromPermanentAddressForm (form) {
  const addressLines = [
    form.addressLine1,
    form.addressLine2,
    form.townOrCity,
    form.postcode
  ].filter(Boolean)

  return {
    name: form.name,
    addressLines,
    county: form.county,
    country: 'United Kingdom',
    email: form.email,
    phone: form.phone
  }
}

function buildPermanentAddressAnimalRadioItems (animal, sessionData, selectedValue, newAddressConditionalHtml) {
  const placeOfDestinationHint = formatAddressAsSingleLine(sessionData.placeOfDestinationAddress)

  const sameAsPodItem = {
    value: 'same-as-pod',
    text: 'Same as the place of destination (POD)',
    checked: selectedValue === 'same-as-pod'
  }

  if (placeOfDestinationHint) {
    sameAsPodItem.hint = {
      text: placeOfDestinationHint
    }
  }

  const newAddressItem = {
    value: 'new-address',
    text: 'Enter a new address',
    hint: {
      text: 'This is where they will stay after spending 48 hours at the place of destination.'
    },
    checked: selectedValue === 'new-address'
  }

  if (newAddressConditionalHtml) {
    newAddressItem.conditional = {
      html: newAddressConditionalHtml
    }
  }

  return [
    sameAsPodItem,
    newAddressItem
  ]
}

function renderPermanentAddressNewAddressFields (app, animalKey, values, errors) {
  return new Promise((resolve, reject) => {
    app.render('heroku/partials/permanent-address-new-address-fields', {
      animalKey,
      values,
      data: { errors }
    }, (error, html) => {
      if (error) {
        reject(error)
        return
      }

      resolve(html)
    })
  })
}

function buildPermanentAddressAnimalsViewModel (app, sessionData, submittedChoices = {}, submittedAddressDetails = {}, errors = {}) {
  const savedAddresses = getPermanentAnimalAddresses(sessionData)
  const animals = buildPermanentAddressAnimalList(sessionData)

  if (!animals.length) {
    return Promise.resolve([])
  }

  return Promise.all(animals.map(async (animal) => {
    const savedChoice = savedAddresses[animal.key] ? savedAddresses[animal.key].choice : ''
    const selectedValue = Object.prototype.hasOwnProperty.call(submittedChoices, animal.key)
      ? submittedChoices[animal.key]
      : savedChoice
    const values = submittedAddressDetails[animal.key] ||
      getPermanentAddressFormValuesFromSession(sessionData, animal.key)
    const conditionalHtml = await renderPermanentAddressNewAddressFields(
      app,
      animal.key,
      values,
      errors
    )

    return {
      ...animal,
      radioItems: buildPermanentAddressAnimalRadioItems(
        animal,
        sessionData,
        selectedValue,
        conditionalHtml
      )
    }
  }))
}

function copyAddressToPermanentAnimalEntry (sessionData, animalKey, address, choice) {
  if (!address || !address.name) {
    return false
  }

  if (!sessionData.permanentAnimalAddresses || typeof sessionData.permanentAnimalAddresses !== 'object') {
    sessionData.permanentAnimalAddresses = {}
  }

  sessionData.permanentAnimalAddresses[animalKey] = {
    choice,
    addressId: address.id || null,
    address: {
      name: address.name,
      addressLines: [...(address.addressLines || [])],
      country: address.country || 'United Kingdom',
      email: address.email || '',
      phone: address.phone || ''
    }
  }

  return true
}

function syncPermanentAddressSummary (sessionData) {
  const animals = buildPermanentAddressAnimalList(sessionData)
  const saved = getPermanentAnimalAddresses(sessionData)

  if (!animals.length) {
    return
  }

  const allSameAsPod = animals.every((animal) => saved[animal.key] && saved[animal.key].choice === 'same-as-pod')

  if (allSameAsPod && sessionData.placeOfDestinationAddress) {
    sessionData.permanentAddressSameAsDestination = 'yes'
    sessionData.permanentAddressId = sessionData.placeOfDestinationAddressId
    sessionData.permanentAddress = {
      name: sessionData.placeOfDestinationAddress.name,
      addressLines: [...(sessionData.placeOfDestinationAddress.addressLines || [])],
      country: sessionData.placeOfDestinationAddress.country
    }
    sessionData.permanentAddressSummary = null
    return
  }

  sessionData.permanentAddressSameAsDestination = 'no'

  const addresses = animals
    .map((animal) => saved[animal.key] && saved[animal.key].address)
    .filter(Boolean)

  if (addresses.length === 1) {
    sessionData.permanentAddressId = saved[animals[0].key].addressId || null
    sessionData.permanentAddress = {
      name: addresses[0].name,
      addressLines: [...(addresses[0].addressLines || [])],
      country: addresses[0].country
    }
    sessionData.permanentAddressSummary = null
    return
  }

  sessionData.permanentAddressId = null
  sessionData.permanentAddress = null
  sessionData.permanentAddressSummary = `Permanent addresses added for ${animals.length} animals`
}

function hasPermanentAddressAnimalsComplete (sessionData) {
  if (sessionData.permanentAddressSameAsDestination !== 'no') {
    return false
  }

  const animals = buildPermanentAddressAnimalList(sessionData)
  const saved = getPermanentAnimalAddresses(sessionData)

  if (!animals.length) {
    return false
  }

  return animals.every((animal) => {
    const entry = saved[animal.key]

    return entry && entry.address && entry.address.name
  })
}

function parsePermanentAddressChoices (body) {
  const rawChoices = body.permanentAddressChoice

  if (!rawChoices || typeof rawChoices !== 'object') {
    return {}
  }

  return Object.fromEntries(
    Object.entries(rawChoices).map(([key, value]) => [key, String(value || '').trim()])
  )
}

function validatePermanentAddressAnimalsForm (choices, sessionData, addressDetails = {}) {
  const animals = buildPermanentAddressAnimalList(sessionData)
  const errors = {}
  const errorList = []

  animals.forEach((animal) => {
    const choice = choices[animal.key]
    const errorPrefix = getPermanentAddressDetailsErrorPrefix(animal.key)

    if (!choice) {
      return
    }

    if (!['same-as-pod', 'new-address'].includes(choice)) {
      return
    }

    if (choice === 'same-as-pod' && !sessionData.placeOfDestinationAddress) {
      const errorKey = `permanentAddressChoice-${animal.key}`

      errors[errorKey] = {
        text: 'Add a place of destination before you can continue'
      }
      errorList.push({
        text: 'Add a place of destination before you can continue',
        href: `#permanent-address-choice-${animal.key}`
      })
      return
    }

    if (choice !== 'new-address') {
      return
    }

    const form = addressDetails[animal.key] || getEmptyPermanentAddressFormValues()

    if (!form.name) {
      errors[`${errorPrefix}-name`] = { text: 'Enter a name or organisation name' }
      errorList.push({
        text: `Enter a name or organisation name for ${animal.heading}`,
        href: `#${errorPrefix}-name`
      })
    }

    if (!form.addressLine1) {
      errors[`${errorPrefix}-address-line-1`] = { text: 'Enter address line 1' }
      errorList.push({
        text: `Enter address line 1 for ${animal.heading}`,
        href: `#${errorPrefix}-address-line-1`
      })
    }

    if (!form.townOrCity) {
      errors[`${errorPrefix}-town-or-city`] = { text: 'Enter a town or city' }
      errorList.push({
        text: `Enter a town or city for ${animal.heading}`,
        href: `#${errorPrefix}-town-or-city`
      })
    }

    if (!form.postcode) {
      errors[`${errorPrefix}-postcode`] = { text: 'Enter a postcode or Zip code' }
      errorList.push({
        text: `Enter a postcode or Zip code for ${animal.heading}`,
        href: `#${errorPrefix}-postcode`
      })
    }

    if (!form.email) {
      errors[`${errorPrefix}-email`] = { text: 'Enter an email address' }
      errorList.push({
        text: `Enter an email address for ${animal.heading}`,
        href: `#${errorPrefix}-email`
      })
    }

    if (!form.phone) {
      errors[`${errorPrefix}-phone`] = { text: 'Enter a phone number' }
      errorList.push({
        text: `Enter a phone number for ${animal.heading}`,
        href: `#${errorPrefix}-phone`
      })
    }
  })

  return { errors, errorList, choices, addressDetails }
}

function getPermanentAddressAnimalByKey (sessionData, animalKey) {
  return buildPermanentAddressAnimalList(sessionData).find((animal) => animal.key === animalKey) || null
}

function renderPermanentAddressAnimalsPage (req, res, locals = {}) {
  const sessionData = req.session.data
  const submittedChoices = locals.submittedChoices || {}
  const submittedAddressDetails = locals.submittedAddressDetails || {}
  const errors = locals.errors || sessionData.errors || {}

  return buildPermanentAddressAnimalsViewModel(
    req.app,
    sessionData,
    submittedChoices,
    submittedAddressDetails,
    errors
  ).then((animals) => {
    return res.render('permanent-address-animals', {
      backLink: '/roles-and-addresses',
      notificationReference: sessionData.notificationReference || PROTOTYPE_NOTIFICATION_REFERENCE,
      animals,
      data: sessionData,
      ...locals
    })
  })
}

function renderPermanentAddressPage (req, res, locals = {}) {
  const sessionData = req.session.data
  const selectedValue = locals.permanentAddressSameAsDestination != null
    ? locals.permanentAddressSameAsDestination
    : sessionData.permanentAddressSameAsDestination || ''

  return res.render('permanent-address', {
    backLink: '/roles-and-addresses',
    notificationReference: sessionData.notificationReference || PROTOTYPE_NOTIFICATION_REFERENCE,
    radioItems: buildPermanentAddressRadioItems(sessionData, selectedValue),
    data: sessionData,
    ...locals
  })
}

function renderRolesAndAddressesPage (req, res, locals = {}) {
  const sessionData = req.session.data
  const successMessage = sessionData.consignmentAddressSuccessMessage || null
  const fromTemplateReview = isFromTemplateReview(req) || isEditingTemplateFromReview(sessionData)

  if (successMessage) {
    delete sessionData.consignmentAddressSuccessMessage
  }

  // Experimental "address types added as you use them": hints end with a full stop
  const addressSections = buildConsignmentAddressSections(sessionData)
    .map((section) => (isInferredAddressTypesDesign(req, res) && typeof section.hint === 'string')
      ? { ...section, hint: (INFERRED_ROLES_PAGE_HINTS[section.id] || section.hint).replace(/^This is (the|where) /, (match, word) => word === 'the' ? 'The ' : 'Where ').replace(/([^.])$/, '$1.') }
      : section)

  return res.render('roles-and-addresses', {
    backLink: getJourneyBackLink(req, '/notification-hub'),
    fromTemplateReview,
    notificationReference: sessionData.notificationReference || PROTOTYPE_NOTIFICATION_REFERENCE,
    addressSections,
    successMessage,
    data: sessionData,
    ...locals
  })
}

function splitCphNumber (cphNumber) {
  const value = (cphNumber || '').trim()
  const match = value.match(/^(\d{1,2})\/(\d{1,3})\/(\d{1,4})$/)

  if (!match) {
    return {
      county: '',
      parish: '',
      holding: ''
    }
  }

  return {
    county: match[1],
    parish: match[2],
    holding: match[3]
  }
}

function parseCphNumberBody (body = {}) {
  return {
    county: (body['cphNumber-county'] || '').trim(),
    parish: (body['cphNumber-parish'] || '').trim(),
    holding: (body['cphNumber-holding'] || '').trim()
  }
}

function validateCphNumber (input) {
  let county = ''
  let parish = ''
  let holding = ''

  if (typeof input === 'object' && input !== null) {
    county = (input.county || '').trim()
    parish = (input.parish || '').trim()
    holding = (input.holding || '').trim()
  } else {
    const parts = splitCphNumber(input)
    county = parts.county
    parish = parts.parish
    holding = parts.holding
  }

  const isComplete = Boolean(county && parish && holding)

  return {
    errors: {},
    errorList: [],
    value: isComplete ? `${county}/${parish}/${holding}` : '',
    parts: { county, parish, holding }
  }
}

function renderCphNumberPage (req, res, locals = {}) {
  const sessionData = req.session.data
  const cphNumber = locals.cphNumber != null ? locals.cphNumber : sessionData.cphNumber || ''
  const cphNumberParts = locals.cphNumberParts || splitCphNumber(cphNumber)

  return res.render('cph-number', {
    backLink: '/roles-and-addresses',
    notificationReference: sessionData.notificationReference || PROTOTYPE_NOTIFICATION_REFERENCE,
    cphNumber,
    cphNumberParts,
    data: sessionData,
    ...locals
  })
}

function hasTransportDetailsComplete (sessionData) {
  return Boolean(sessionData.transporter && sessionData.transporter.name)
}

function formatTransporterForSearch (transporter) {
  return [
    transporter.name,
    transporter.address,
    transporter.approvalNumber,
    transporter.type,
    transporter.status
  ].join(' ').toLowerCase()
}

function getTransporterById (transporterId, sessionData = {}) {
  return getAllTransporters(sessionData).find((transporter) => transporter.id === transporterId)
}

function getSessionTransporters (sessionData) {
  return sessionData.addedTransporters || []
}

function getAllTransporters (sessionData = {}) {
  // The transporter redesign also lists example Northern Ireland transporters
  if (sessionData && sessionData.transporterDesign === 'new') {
    const deletedIds = sessionData.deletedTransporterIds || []
    const edits = sessionData.transporterEdits || {}

    // Northern Ireland transporters can be changed or deleted in the redesign
    return [
      ...getSessionTransporters(sessionData),
      ...northernIrelandTransporters,
      ...greatBritainTransporters.transporters,
      ...transporters.filter((transporter) => !greatBritainTransporters.replacedTransporterIds.includes(transporter.id))
    ]
      .filter((transporter) => !deletedIds.includes(transporter.id))
      .map((transporter) => ({
        ...transporter,
        ...(transporterRedesignContactDetails[transporter.id] || {}),
        ...(edits[transporter.id] || {})
      }))
  }

  return [...getSessionTransporters(sessionData), ...transporters]
}

// Design release 2.1 asks for the transporter type first, then shows a list
// of only commercial or only private transporters
const TRANSPORTER_TYPE_FLOW_BASE = '/design-release-2.1'
const TRANSPORTER_LIST_TYPES = ['commercial', 'private']

// The redesign sits alongside the original design so both can be demonstrated.
// Add ?transporter-design=new (or =original) to the Design release 2.1
// dashboard or transporter page to switch. The choice is kept in the session.
function applyTransporterDesignChoice (req, res) {
  // The same links can also switch the address book design (see getAddressBookDesign)
  getAddressBookDesign(req, res)

  const choice = String((req.query && req.query['transporter-design']) || '').trim().toLowerCase()

  if (
    res && res.locals && res.locals.journeyBasePath === TRANSPORTER_TYPE_FLOW_BASE &&
    ['new', 'original'].includes(choice)
  ) {
    req.session.data.transporterDesign = choice
  }
}

function isTransporterTypeFlow (req, res) {
  return Boolean(
    res && res.locals && res.locals.journeyBasePath === TRANSPORTER_TYPE_FLOW_BASE &&
    req && req.session && req.session.data && req.session.data.transporterDesign === 'new'
  )
}

function normaliseTransporterListType (value) {
  const type = String(value || '').trim().toLowerCase()

  return TRANSPORTER_LIST_TYPES.includes(type) ? type : ''
}

// Transporters authorised by DAERA are added by users, so users can change or
// delete them. Transporters approved by APHA in Great Britain are read only.
function isNorthernIrelandTransporter (transporter) {
  if (!transporter || normaliseTransporterListType(transporter.type) !== 'commercial') {
    return false
  }

  return transporter.approvedBy
    ? transporter.approvedBy === 'Northern Ireland'
    : transporter.status === 'New'
}

// In the redesign, users can change or delete Northern Ireland commercial
// transporters and any private transporter
function canManageTransporter (transporter) {
  return isNorthernIrelandTransporter(transporter) ||
    Boolean(transporter && normaliseTransporterListType(transporter.type) === 'private')
}

function getTransporterEditForm (transporter) {
  const details = transporter.details || {}
  const parts = String(transporter.address || '').split(',').map((part) => part.trim()).filter(Boolean)
  // Without saved address lines, read them from "line 1, [line 2,] town, county, postcode"
  const fromAddress = parts.length >= 4
    ? {
        addressLine1: parts[0],
        addressLine2: parts.slice(1, parts.length - 3).join(', '),
        townOrCity: parts[parts.length - 3],
        county: parts[parts.length - 2],
        postcode: parts[parts.length - 1]
      }
    : { addressLine1: parts[0] || '', addressLine2: '', townOrCity: parts[1] || '', county: '', postcode: parts[2] || '' }

  return {
    authorisationNumber: transporter.approvalNumber || '',
    name: transporter.name || '',
    addressLine1: details.addressLine1 || fromAddress.addressLine1,
    addressLine2: details.addressLine1 ? (details.addressLine2 || '') : fromAddress.addressLine2,
    townOrCity: details.townOrCity || fromAddress.townOrCity,
    county: details.addressLine1 ? (details.county || '') : fromAddress.county,
    postcode: details.postcode || fromAddress.postcode,
    email: transporter.email != null ? transporter.email : (details.email || ''),
    phone: transporter.telephone != null ? transporter.telephone : (details.phone || '')
  }
}

function parseTransporterEditFormBody (body) {
  const field = (name) => String(body[name] || '').trim()

  return {
    authorisationNumber: field('transporterEditAuthorisationNumber'),
    name: field('transporterEditName'),
    addressLine1: field('transporterEditAddressLine1'),
    addressLine2: field('transporterEditAddressLine2'),
    townOrCity: field('transporterEditTownOrCity'),
    county: field('transporterEditCounty'),
    postcode: field('transporterEditPostcode'),
    email: field('transporterEditEmail'),
    phone: field('transporterEditPhone')
  }
}

function validateTransporterEditForm (form, isPrivate = false) {
  const errors = {}
  const errorList = []
  const addError = (key, text, href) => {
    errors[key] = { text }
    errorList.push({ text, href })
  }

  if (!isPrivate && !form.authorisationNumber) {
    addError('transporterEditAuthorisationNumber', 'Enter a transporter authorisation number', '#transporter-edit-authorisation-number')
  }

  if (!form.name) {
    addError('transporterEditName', 'Enter a name or organisation name', '#transporter-edit-name')
  }

  if (!form.addressLine1) {
    addError('transporterEditAddressLine1', 'Enter address line 1', '#transporter-edit-address-line-1')
  }

  if (!form.townOrCity) {
    addError('transporterEditTownOrCity', 'Enter a town or city', '#transporter-edit-town-or-city')
  }

  if (isPrivate) {
    if (!form.postcode) {
      addError('transporterEditPostcode', 'Enter a postcode', '#transporter-edit-postcode')
    }
  } else if (!form.postcode || !isUkPostcode(form.postcode) || !/^bt/i.test(form.postcode)) {
    addError('transporterEditPostcode', 'Enter a full Northern Ireland postcode, like BT1 5GS', '#transporter-edit-postcode')
  }

  return { errors, errorList }
}

// Finds a transporter the user can change or delete, for those pages.
// Anything else goes back to the transporter page.
function getManageableTransporter (req, res) {
  const transporter = isTransporterTypeFlow(req, res)
    ? getTransporterById((req.params.transporterId || '').trim(), req.session.data)
    : null

  return canManageTransporter(transporter) ? transporter : null
}

function getTransporterListPath (transporter) {
  return `/transporter?type=${normaliseTransporterListType(transporter.type) || 'commercial'}`
}

function renderTransporterEditPage (req, res, transporter, locals = {}) {
  return res.render('transporter-edit', {
    backLink: getTransporterListPath(transporter),
    isPrivate: normaliseTransporterListType(transporter.type) === 'private',
    formAction: `/transporter/${encodeURIComponent(transporter.id)}/edit`,
    formValues: getTransporterEditForm(transporter),
    notificationReference: req.session.data.notificationReference || PROTOTYPE_NOTIFICATION_REFERENCE,
    data: req.session.data,
    ...locals
  })
}

function buildTransporterResults (searchQuery = '', sessionData = {}, listType = '', addressBookBasePath = '/address-book') {
  const query = searchQuery.trim().toLowerCase()
  const allTransporters = getAllTransporters(sessionData).filter((transporter) =>
    !listType || normaliseTransporterListType(transporter.type) === listType
  )
  const returnPath = listType ? `/transporter?type=${listType}` : '/transporter'
  const filtered = query
    ? allTransporters.filter((transporter) => formatTransporterForSearch(transporter).includes(query))
    : allTransporters

  return {
    transporters: filtered.map((transporter) => ({
      ...transporter,
      searchText: formatTransporterForSearch(transporter),
      viewHref: buildAddressViewHref(transporter.id, returnPath, addressBookBasePath),
      // Shown under the address in the redesign's lists
      contactPhone: transporter.telephone != null ? transporter.telephone : ((transporter.details || {}).phone || ''),
      contactEmail: transporter.email != null ? transporter.email : ((transporter.details || {}).email || ''),
      canManage: canManageTransporter(transporter),
      approvedBy: isNorthernIrelandTransporter(transporter) ? 'DAERA' : 'APHA',
      editHref: `/transporter/${encodeURIComponent(transporter.id)}/edit`,
      deleteHref: `/transporter/${encodeURIComponent(transporter.id)}/delete`
    }))
  }
}

function renderTransporterTypePage (req, res, locals = {}) {
  const sessionData = req.session.data

  return res.render('transporter-type', {
    backLink: getJourneyBackLink(req, '/notification-hub'),
    notificationReference: sessionData.notificationReference || PROTOTYPE_NOTIFICATION_REFERENCE,
    selectedTransporterType: normaliseTransporterListType(sessionData.transporter && sessionData.transporter.type),
    data: sessionData,
    ...locals
  })
}

function renderTransporterPage (req, res, locals = {}) {
  const sessionData = req.session.data
  const searchQuery = locals.searchQuery != null ? locals.searchQuery : ''
  const successMessage = sessionData.transporterSuccessMessage || null
  const fromTemplateReview = isFromTemplateReview(req) || isEditingTemplateFromReview(sessionData)

  if (successMessage) {
    delete sessionData.transporterSuccessMessage
  }

  return res.render(isTransporterTypeFlow(req, res) ? 'transporter-redesign' : 'transporter', {
    backLink: getJourneyBackLink(req, '/notification-hub'),
    fromTemplateReview,
    notificationReference: sessionData.notificationReference || PROTOTYPE_NOTIFICATION_REFERENCE,
    // View details opens this version's own address book, so the user stays
    // in the version they are in and Back returns to its transporter page.
    // (Versions without their own address book still get /address-book.)
    transporterResults: buildTransporterResults(
      searchQuery,
      sessionData,
      locals.transporterListType || '',
      getAddressBookBasePath(res)
    ),
    selectedTransporterId: locals.selectedTransporterId != null
      ? locals.selectedTransporterId
      : sessionData.transporterId || getMatchingTransporterIdForSession(sessionData) || '',
    searchQuery,
    successMessage,
    data: sessionData,
    ...locals
  })
}

// A template keeps its transporter's details but not which one in the list it
// was. The updated versions find it again by name and approval number, so its row is
// selected when the list is shown.
function getMatchingTransporterIdForSession (sessionData) {
  const selected = sessionData.transporter

  if (!hasJourneyUpdates(sessionData) || !selected || !selected.name) {
    return null
  }

  const normalise = (value) => String(value || '').trim().toLowerCase()
  const match = getAllTransporters(sessionData).find((transporter) => {
    return normalise(transporter.name) === normalise(selected.name) &&
      (!selected.approvalNumber || normalise(transporter.approvalNumber) === normalise(selected.approvalNumber))
  })

  return match ? match.id : null
}

function syncTransporterSession (sessionData, transporter) {
  sessionData.transporterId = transporter.id
  sessionData.transporter = {
    name: transporter.name,
    address: transporter.address,
    approvalNumber: transporter.approvalNumber,
    type: transporter.type,
    status: transporter.status
  }
}

const transporterTypeValues = transporterTypes.map((item) => item.value)
const COMMERCIAL_TRANSPORTER_COUNTRY = 'Northern Ireland'

function buildCommercialTransporterCountryItems () {
  return [{
    value: COMMERCIAL_TRANSPORTER_COUNTRY,
    text: COMMERCIAL_TRANSPORTER_COUNTRY,
    selected: true
  }]
}

function renderTransporterAddPage (req, res, locals = {}) {
  const sessionData = req.session.data
  const fromAddressBook = Boolean(sessionData.addressBookAddingTransporter)
  const addressBookBasePath = getAddressBookBasePath(res)
  const journeyBasePath = res.locals.journeyBasePath || ''

  return res.render('transporter-add', {
    backLink: fromAddressBook
      ? `${addressBookBasePath}/add`
      : `${journeyBasePath}/transporter`,
    formAction: `${journeyBasePath}/transporter/add`,
    transporterTypeOptions: transporterTypes,
    selectedTransporterType: locals.selectedTransporterType != null
      ? locals.selectedTransporterType
      : sessionData.transporterAddType || '',
    data: sessionData,
    ...locals
  })
}

function validateTransporterType (transporterType) {
  const value = (transporterType || '').trim()
  const validValues = transporterTypes.map((item) => item.value)

  if (!validValues.includes(value)) {
    return {
      errors: {
        transporterType: {
          text: 'Select a transporter type'
        }
      },
      errorList: [{
        text: 'Select a transporter type',
        href: '#transporter-type-private'
      }],
      value
    }
  }

  return {
    errors: {},
    errorList: [],
    value
  }
}

function redirectIfTransporterAddTypeNot (req, res, expectedType) {
  // Design release 2.1 links to each add journey from its own transporter
  // list, so the type is already known
  if (isTransporterTypeFlow(req, res)) {
    req.session.data.transporterAddType = expectedType
    return false
  }

  if (req.session.data.transporterAddType === expectedType) {
    return false
  }

  res.redirect('/transporter/add')
  return true
}

function getTransporterPrivateForm (sessionData) {
  return {
    name: '',
    addressLine1: '',
    addressLine2: '',
    townOrCity: '',
    county: '',
    postcode: '',
    country: 'United Kingdom',
    email: '',
    phone: '',
    ...(sessionData.transporterPrivateForm || {})
  }
}

function parseTransporterPrivateFormBody (body) {
  return {
    name: (body.transporterPrivateName || '').trim(),
    addressLine1: (body.transporterPrivateAddressLine1 || '').trim(),
    addressLine2: (body.transporterPrivateAddressLine2 || '').trim(),
    townOrCity: (body.transporterPrivateTownOrCity || '').trim(),
    county: (body.transporterPrivateCounty || '').trim(),
    postcode: (body.transporterPrivatePostcode || '').trim(),
    country: (body.transporterPrivateCountry || '').trim(),
    email: (body.transporterPrivateEmail || '').trim(),
    phone: (body.transporterPrivatePhone || '').trim()
  }
}

function validateTransporterPrivateForm (form) {
  const errors = {}
  const errorList = []

  const addError = (field, message, href) => {
    errors[field] = { text: message }
    errorList.push({ text: message, href })
  }

  if (!form.name) {
    addError('transporterPrivateName', 'Enter a name or organisation name', '#transporter-private-name')
  }

  if (!form.addressLine1) {
    addError('transporterPrivateAddressLine1', 'Enter address line 1', '#transporter-private-address-line-1')
  }

  if (!form.townOrCity) {
    addError('transporterPrivateTownOrCity', 'Enter a town or city', '#transporter-private-town-or-city')
  }

  if (!form.postcode) {
    addError('transporterPrivatePostcode', 'Enter a postcode or Zip code', '#transporter-private-postcode')
  }

  if (!form.country) {
    addError('transporterPrivateCountry', 'Select a country', '#transporter-private-country')
  }

  if (!form.email) {
    addError('transporterPrivateEmail', 'Enter an email address', '#transporter-private-email')
  }

  if (!form.phone) {
    addError('transporterPrivatePhone', 'Enter a phone number', '#transporter-private-phone')
  }

  return { errors, errorList, value: form }
}

function formatTransporterFormAddress (form) {
  return [
    form.addressLine1,
    form.addressLine2,
    form.townOrCity,
    form.county,
    form.postcode,
    form.country
  ].filter(Boolean).join(', ')
}

function buildTransporterAddressDetails (form) {
  return {
    nameOrOrganisation: form.name,
    addressLine1: form.addressLine1,
    addressLine2: form.addressLine2,
    townOrCity: form.townOrCity,
    county: form.county,
    postcode: form.postcode,
    country: form.country,
    email: form.email,
    phone: form.phone
  }
}

function buildPrivateTransporterFromForm (form) {
  return {
    id: `added-transporter-${Date.now()}`,
    name: form.name,
    address: formatTransporterFormAddress(form),
    approvalNumber: 'Not applicable',
    type: 'Private',
    status: 'New',
    statusTagClass: 'app-transporter-table__tag--new',
    details: buildTransporterAddressDetails(form)
  }
}

function getTransporterCommercialForm (sessionData) {
  return {
    authorisationNumber: '',
    name: '',
    addressLine1: '',
    addressLine2: '',
    townOrCity: '',
    county: '',
    postcode: '',
    email: '',
    phone: '',
    ...(sessionData.transporterCommercialForm || {}),
    country: COMMERCIAL_TRANSPORTER_COUNTRY
  }
}

function parseTransporterCommercialFormBody (body) {
  const lookupAddressId = (body.addressBookLookupAddressId || '').trim()
  const lookupManualAddress = lookupAddressId
    ? getAddressDetailsFromLookup(lookupAddressId)
    : null
  const manualAddressEntry = body.manualAddressEntry === 'true' || body.manualAddressEntry === true

  return {
    authorisationNumber: (body.transporterCommercialAuthorisationNumber || '').trim(),
    name: (body.transporterCommercialName || '').trim() ||
      (lookupManualAddress && lookupManualAddress.nameOrOrganisation) ||
      '',
    addressLine1: (body.transporterCommercialAddressLine1 || '').trim() ||
      (lookupManualAddress && lookupManualAddress.addressLine1) ||
      '',
    addressLine2: (body.transporterCommercialAddressLine2 || '').trim() ||
      (lookupManualAddress && lookupManualAddress.addressLine2) ||
      '',
    townOrCity: (body.transporterCommercialTownOrCity || '').trim() ||
      (lookupManualAddress && lookupManualAddress.townOrCity) ||
      '',
    county: (body.transporterCommercialCounty || '').trim() ||
      (lookupManualAddress && lookupManualAddress.county) ||
      '',
    postcode: (body.transporterCommercialPostcode || '').trim() ||
      (lookupManualAddress && lookupManualAddress.postcode) ||
      '',
    country: COMMERCIAL_TRANSPORTER_COUNTRY,
    email: (body.transporterCommercialEmail || '').trim(),
    phone: (body.transporterCommercialPhone || '').trim(),
    lookupAddressId,
    addressLookup: (body.addressLookup || '').trim(),
    manualAddressEntry
  }
}

function validateTransporterCommercialForm (form) {
  const errors = {}
  const errorList = []

  const addError = (field, message, href) => {
    errors[field] = { text: message }
    errorList.push({ text: message, href })
  }

  if (!form.authorisationNumber) {
    addError(
      'transporterCommercialAuthorisationNumber',
      'Enter a transporter authorisation number',
      '#transporter-commercial-authorisation-number'
    )
  }

  if (!form.name) {
    addError('transporterCommercialName', 'Enter a name or organisation name', '#transporter-commercial-name')
  }

  if (!form.addressLine1) {
    addError(
      'transporterCommercialAddressLine1',
      'Enter address line 1',
      '#transporter-commercial-address-line-1'
    )
  }

  if (!form.townOrCity) {
    addError(
      'transporterCommercialTownOrCity',
      'Enter a town or city',
      '#transporter-commercial-town-or-city'
    )
  }

  if (!form.postcode) {
    addError(
      'transporterCommercialPostcode',
      'Enter a postcode or Zip code',
      '#transporter-commercial-postcode'
    )
  }

  if (!form.country) {
    addError('transporterCommercialCountry', 'Select a country', '#transporter-commercial-country')
  }

  if (!form.email) {
    addError('transporterCommercialEmail', 'Enter an email address', '#transporter-commercial-email')
  }

  if (!form.phone) {
    addError('transporterCommercialPhone', 'Enter a phone number', '#transporter-commercial-phone')
  }

  return { errors, errorList, value: form }
}

function buildCommercialTransporterFromForm (form) {
  return {
    id: `added-transporter-${Date.now()}`,
    name: form.name,
    address: formatTransporterFormAddress(form),
    approvalNumber: form.authorisationNumber,
    type: 'Commercial',
    status: 'New',
    statusTagClass: 'app-transporter-table__tag--new',
    details: buildTransporterAddressDetails(form)
  }
}

function formatTransporterSuccessMessage (name) {
  const trimmed = (name || '').trim()

  if (!trimmed) {
    return 'Transporter added.'
  }

  return `${trimmed.charAt(0).toUpperCase()}${trimmed.slice(1).toLowerCase()} transporter added.`
}

function mapAddedTransporterToAddressBookEntry (transporter, addressBookPath = '/address-book') {
  const details = transporter.details || {}
  const addressLines = transporter.address
    ? String(transporter.address).split(',').map((part) => part.trim()).filter(Boolean)
    : [
      details.addressLine1,
      details.addressLine2,
      [details.townOrCity, details.county, details.postcode].filter(Boolean).join(', ')
    ].filter(Boolean)
  const typeLabel = transporter.type || 'Commercial'

  return {
    id: transporter.id,
    name: transporter.name,
    type: 'transporter',
    types: ['transporter'],
    typeLabel,
    typeLabels: [typeLabel],
    category: 'transporter',
    address: transporter.address || addressLines.join(', '),
    addressLines,
    approvalNumber: transporter.approvalNumber || '',
    country: details.country || '',
    details: {
      nameOrOrganisation: details.nameOrOrganisation || transporter.name,
      addressLine1: details.addressLine1 || '',
      addressLine2: details.addressLine2 || '',
      townOrCity: details.townOrCity || '',
      county: details.county || '',
      postcode: details.postcode || '',
      country: details.country || '',
      email: details.email || '',
      phone: details.phone || transporter.telephone || ''
    },
    searchText: [
      transporter.name,
      typeLabel,
      transporter.address,
      transporter.approvalNumber,
      details.country
    ].filter(Boolean).join(' ').toLowerCase(),
    viewHref: `${addressBookPath}/${transporter.id}`
  }
}

function saveAddedTransporter (sessionData, transporter, options = {}) {
  if (!sessionData.addedTransporters) {
    sessionData.addedTransporters = []
  }

  sessionData.addedTransporters.unshift(transporter)
  syncTransporterSession(sessionData, transporter)

  const fromAddressBook = Boolean(
    options.fromAddressBook != null
      ? options.fromAddressBook
      : sessionData.addressBookAddingTransporter
  )

  if (fromAddressBook) {
    const addressBookPath = options.addressBookPath || '/address-book'

    if (!sessionData.addressBookAddedAddresses) {
      sessionData.addressBookAddedAddresses = []
    }

    sessionData.addressBookAddedAddresses.unshift(
      mapAddedTransporterToAddressBookEntry(transporter, addressBookPath)
    )
    sessionData.addressBookSuccessMessage = formatAddressBookSuccessMessage(transporter.name)
    sessionData.addressBookAddingTransporter = null
    sessionData.transporterAddType = null
    sessionData.transporterSuccessMessage = null

    return {
      redirectTo: `${addressBookPath}?category=transporter`
    }
  }

  sessionData.transporterSuccessMessage = formatTransporterSuccessMessage(transporter.name)

  return {
    redirectTo: '/transporter'
  }
}

function getTransporterAddCancelRedirect (req, res) {
  const fromAddressBook = Boolean(req.session.data.addressBookAddingTransporter)
  const addressBookBasePath = getAddressBookBasePath(res)

  req.session.data.addressBookAddingTransporter = null
  req.session.data.transporterAddType = null

  if (fromAddressBook) {
    return `${addressBookBasePath}?category=transporter`
  }

  return '/'
}

function renderTransporterAddPrivatePage (req, res, locals = {}) {
  const sessionData = req.session.data
  const formValues = locals.formValues || getTransporterPrivateForm(sessionData)
  const fromAddressBook = Boolean(sessionData.addressBookAddingTransporter)
  // UK postcode lookup in the updated versions; other countries use manual entry
  const showAddressLookup = Boolean(res.locals.isDesignRelease2Version)
  const privateAddressErrors = [
    'transporterPrivateAddressLine1',
    'transporterPrivateTownOrCity',
    'transporterPrivatePostcode',
    'transporterPrivateCountry'
  ]
  const lookupStep = !showAddressLookup
    ? ''
    : (locals.lookupStep || ((
        formValues.addressLine1 ||
        (sessionData.errors && privateAddressErrors.some((field) => sessionData.errors[field])) ||
        locals.showDetails
      )
        ? 'details'
        : 'postcode'))

  return res.render(isTransporterTypeFlow(req, res) ? 'transporter-add-private-redesign' : 'transporter-add-private', {
    backLink: isTransporterTypeFlow(req, res) && !fromAddressBook
      ? '/transporter?type=private'
      : '/transporter/add',
    showDuplicateWarning: isTransporterTypeFlow(req, res) && !fromAddressBook,
    showAddressLookup,
    lookupStep,
    lookupPostcode: '',
    lookupResultItems: [],
    formValues,
    countryItems: buildAddressBookCountryItems(formValues.country),
    cancelButtonText: fromAddressBook
      ? 'Cancel and return to address book'
      : 'Cancel and return to dashboard',
    data: sessionData,
    ...locals
  })
}

function renderTransporterAddCommercialPage (req, res, locals = {}) {
  const sessionData = req.session.data
  const isDr2 = Boolean(res.locals.isDesignRelease2Version)
  const formValues = locals.formValues || getTransporterCommercialForm(sessionData)
  const showAddressLookup = isDr2
  const addressErrors = [
    'transporterCommercialAddressLine1',
    'transporterCommercialTownOrCity',
    'transporterCommercialPostcode',
    'transporterCommercialCountry'
  ]
  const hasAddressErrors = Boolean(
    sessionData.errors &&
    addressErrors.some((field) => sessionData.errors[field])
  )
  const showManualAddress = locals.showManualAddress != null
    ? locals.showManualAddress
    : (
      !showAddressLookup ||
      hasAddressErrors ||
      Boolean(locals.selectedLookupAddressId) ||
      Boolean(formValues.addressLine1)
    )

  // Steps: transporter (authorisation number), postcode, results, details (name, address, contact)
  const requestedStep = String((req.query && req.query.step) || '').trim()
  const lookupStep = !showAddressLookup
    ? ''
    : (locals.lookupStep || (['transporter', 'postcode'].includes(requestedStep) ? requestedStep : 'transporter'))
  const commercialStepBackLinks = {
    postcode: '/transporter/add/commercial?step=transporter',
    results: '/transporter/add/commercial?step=postcode',
    details: '/transporter/add/commercial?step=postcode'
  }

  return res.render(isTransporterTypeFlow(req, res) ? 'transporter-add-commercial-redesign' : 'transporter-add-commercial', {
    lookupPostcode: '',
    lookupResultItems: [],
    backLink: commercialStepBackLinks[lookupStep] || (
      isTransporterTypeFlow(req, res) && !sessionData.addressBookAddingTransporter
        ? '/transporter?type=commercial'
        : '/transporter/add'
    ),
    showDuplicateWarning: isTransporterTypeFlow(req, res) && !sessionData.addressBookAddingTransporter,
    northernIrelandOnly: isTransporterTypeFlow(req, res),
    postcodeLookupLabel: isTransporterTypeFlow(req, res) ? 'Enter a Northern Ireland postcode' : '',
    notificationReference: sessionData.notificationReference || PROTOTYPE_NOTIFICATION_REFERENCE,
    formValues,
    countryItems: buildCommercialTransporterCountryItems(),
    commercialTransporterCountry: COMMERCIAL_TRANSPORTER_COUNTRY,
    showAddressLookup,
    showManualAddress,
    cancelButtonText: Boolean(sessionData.addressBookAddingTransporter)
      ? 'Cancel and return to address book'
      : 'Cancel and return to dashboard',
    lookupAddressesJson: JSON.stringify(
      showAddressLookup
        ? addressBookLookupAddresses.northernIrelandAddresses
        : addressBookLookupAddresses.addresses
    ),
    addressLookup: locals.addressLookup != null
      ? locals.addressLookup
      : '',
    selectedLookupAddressId: locals.selectedLookupAddressId != null
      ? locals.selectedLookupAddressId
      : '',
    data: sessionData,
    ...locals,
    lookupStep,
    showManualAddress: showAddressLookup ? lookupStep === 'details' : showManualAddress
  })
}

function formatConsignmentAddressForSearch (address) {
  return [
    address.name,
    ...(address.addressLines || []),
    address.country
  ].join(' ').toLowerCase()
}

const CONSIGNMENT_SECTION_TYPE_ALIASES = {
  'place-of-origin': ['place-of-origin'],
  'consignor-or-exporter': ['consignor-or-exporter', 'consignor', 'exporter'],
  consignee: ['consignee'],
  importer: ['importer'],
  'place-of-destination': ['place-of-destination']
}

function getAddressTypeValues (address) {
  if (Array.isArray(address.types) && address.types.length) {
    return address.types
  }

  return [address.type].filter(Boolean)
}

function addressMatchesConsignmentSection (address, sectionId) {
  if (!sectionId) {
    return true
  }

  const aliases = CONSIGNMENT_SECTION_TYPE_ALIASES[sectionId] || [sectionId]
  const addressTypes = getAddressTypeValues(address)

  return addressTypes.some((type) => aliases.includes(type))
}

function mapAddressBookEntryToConsignmentAddress (entry) {
  const details = entry.details || {}
  let addressLines = Array.isArray(entry.addressLines) && entry.addressLines.length
    ? entry.addressLines
    : null

  if (!addressLines && details.addressLine1) {
    const townPostcode = [
      details.townOrCity,
      details.county,
      details.postcode
    ].filter(Boolean).join(', ')

    addressLines = [
      details.addressLine1,
      details.addressLine2,
      townPostcode
    ].filter(Boolean)
  }

  if (!addressLines && entry.address) {
    addressLines = String(entry.address)
      .split(',')
      .map((part) => part.trim())
      .filter(Boolean)
  }

  return {
    id: entry.id,
    type: entry.type,
    types: getAddressTypeValues(entry),
    name: entry.name || details.nameOrOrganisation || '',
    addressLines: addressLines || [],
    country: entry.country || details.country || '',
    email: details.email || entry.email || '',
    telephone: details.phone || entry.telephone || ''
  }
}

function dedupeAddressesById (addresses) {
  const seenIds = new Set()

  return addresses.filter((address) => {
    if (!address || !address.id || seenIds.has(address.id)) {
      return false
    }

    seenIds.add(address.id)
    return true
  })
}

function getConsignmentAddressesForSection (sectionId, sessionData = {}) {
  const staticAddresses = sectionId
    ? consignmentAddresses.filter((address) => addressMatchesConsignmentSection(address, sectionId))
    : consignmentAddresses

  const addedAddresses = (sessionData.consignmentAddedAddresses || [])
    .filter((address) => addressMatchesConsignmentSection(address, sectionId))

  const addedAddressBookIds = new Set(
    (sessionData.addressBookAddedAddresses || []).map((address) => address.id)
  )

  const addressBookAddresses = getAddressBookAddresses(sessionData)
    .filter((address) =>
      addedAddressBookIds.has(address.id) &&
      addressMatchesConsignmentSection(address, sectionId)
    )
    .map(mapAddressBookEntryToConsignmentAddress)

  return dedupeAddressesById([
    ...addedAddresses,
    ...addressBookAddresses,
    ...staticAddresses
  ])
}

function getConsignmentAddressById (addressId, sectionId, sessionData = {}) {
  return getConsignmentAddressesForSection(sectionId, sessionData).find((address) => address.id === addressId)
}

function buildConsignmentAddressResults (searchQuery = '', sectionId = '', sessionData = {}, returnPath = '', addressBookBasePath = null) {
  const sectionAddresses = getConsignmentAddressesForSection(sectionId, sessionData)
  const query = searchQuery.trim().toLowerCase()
  const filtered = query
    ? sectionAddresses.filter((address) => formatConsignmentAddressForSearch(address).includes(query))
    : sectionAddresses
  const resolvedAddressBookBasePath = addressBookBasePath || getAddressBookBasePathFromSession(sessionData)

  return {
    addresses: filtered.map((address) => ({
      ...address,
      searchText: formatConsignmentAddressForSearch(address),
      viewHref: buildAddressViewHref(address.id, returnPath, resolvedAddressBookBasePath)
    })),
    visibleCount: filtered.length,
    totalCount: sectionAddresses.length
  }
}

// Experimental "address types added as you use them": the addresses this page
// can offer are the address book's addresses of the same group (origin and
// consignor, or destination, consignee and importer). Those not yet used for
// this type appear only when they match a search.
function getInferredConsignmentAddresses (section, sessionData) {
  const sectionType = CONSIGNMENT_SECTION_ADDRESS_TYPE_MAP[section.id]
  const group = getInferredAddressTypeGroup(sectionType)

  if (!group) {
    return []
  }

  return getAddressBookAddresses(sessionData)
    .filter((address) => (address.types || []).some((type) => group.includes(type)))
    .map((address) => {
      const consignmentAddress = mapAddressBookEntryToConsignmentAddress(address)
      const otherTypeLabels = (address.types || [])
        .filter((type) => type !== sectionType)
        .map((type) => addressBookData.typeLabels[type] || type)

      return {
        ...consignmentAddress,
        hasSectionType: (address.types || []).includes(sectionType),
        typeLabels: address.typeLabels || [],
        otherTypeLabels
      }
    })
}

// The types this page's "Filter by type" offers: the types in its group
function getInferredTypeFilterValues (section) {
  return normaliseInferredAddressTypes(getInferredAddressTypeGroup(CONSIGNMENT_SECTION_ADDRESS_TYPE_MAP[section.id]) || [])
}

// The filter starts on the type of the page, for example Place of origin.
// "all" shows every type in the group.
function getInferredTypeFilter (section, value) {
  const choice = String(value || '').trim()

  if (choice === 'all' || getInferredTypeFilterValues(section).includes(choice)) {
    return choice
  }

  return CONSIGNMENT_SECTION_ADDRESS_TYPE_MAP[section.id]
}

function buildInferredTypeFilterItems (section, typeFilter) {
  return [{ value: 'all', text: 'All types', selected: typeFilter === 'all' }].concat(
    getInferredTypeFilterValues(section).map((type) => ({
      value: type,
      text: addressBookData.typeLabels[type] || type,
      selected: type === typeFilter
    }))
  )
}

function buildInferredConsignmentAddressResults (section, searchQuery, sessionData, typeFilter, addressBookBasePath) {
  const addresses = getInferredConsignmentAddresses(section, sessionData)
  const query = String(searchQuery || '').trim().toLowerCase()
  const withSearchText = addresses.map((address) => ({
    ...address,
    typeValues: normaliseInferredAddressTypes(address.types || []),
    searchText: `${formatConsignmentAddressForSearch(address)} ${address.typeLabels.join(' ')}`.toLowerCase(),
    viewHref: buildAddressViewHref(address.id, section.path, addressBookBasePath || getAddressBookBasePathFromSession(sessionData))
  }))
  const inFilter = withSearchText.filter((address) => typeFilter === 'all' || address.typeValues.includes(typeFilter))
  const visible = inFilter.filter((address) => !query || address.searchText.includes(query))

  return {
    addresses: withSearchText,
    visibleCount: visible.length,
    totalCount: inFilter.length,
    visibleIds: visible.map((address) => address.id)
  }
}

// Wording under the heading in the experimental version only: what the
// address is, then what to do
const INFERRED_SECTION_DEFINITIONS = {
  'place-of-origin': {
    animals: 'The place of origin is the address where the animals begin their journey to Great Britain.',
    germinal: 'The place of origin is the address where the consignment begins its journey to Great Britain.'
  },
  'consignor-or-exporter': 'The consignor is the person or business sending the consignment.',
  consignee: 'The consignee is the person or business receiving or buying the consignment.',
  importer: 'The importer is usually the same as the consignee, but it can be a different person or business.',
  'place-of-destination': {
    animals: 'The place of destination is where the animals will be unloaded and accommodated for at least 48 hours. If a health certificate is required, it will show this address.',
    germinal: 'The place of destination is where the consignment will be unloaded. If a health certificate is required, it will show this address.'
  }
}

function getInferredIntroParagraphs (section, sessionData) {
  const definition = INFERRED_SECTION_DEFINITIONS[section.id]

  if (!definition) {
    return null
  }

  const label = (getAddressBookAddressTypeLabel(CONSIGNMENT_SECTION_ADDRESS_TYPE_MAP[section.id] || '') || '').toLowerCase()
  const article = /^[aeiou]/i.test(label) ? 'an' : 'a'
  const text = typeof definition === 'string'
    ? definition
    : (getNotificationType(sessionData) === 'germinal-products' ? definition.germinal : definition.animals)

  return [text, 'Choose from your address book or add a new address.']
}

// Headings in the experimental version, where they differ from Design release 2
// (none at the moment: the plain headings, such as "Consignor", are used)
const INFERRED_SECTION_HEADINGS = {}

// The same, on the roles and addresses page
const INFERRED_ROLES_PAGE_HINTS = {
  'consignor-or-exporter': 'The person or business sending the consignment.',
  consignee: 'The person or business receiving or buying the consignment.'
}

const INFERRED_SECTION_HINTS = {
  'consignor-or-exporter': 'Choose a consignor or add a new one from your address book. The consignor is the person or business sending the consignment.'
}

// "consignor", or "consignee or importer": the other types in this page's group
function getInferredOtherTypesText (section) {
  const sectionType = CONSIGNMENT_SECTION_ADDRESS_TYPE_MAP[section.id]
  const group = getInferredAddressTypeGroup(sectionType) || []
  const labels = normaliseInferredAddressTypes(group)
    .filter((type) => type !== sectionType)
    .map((type) => (addressBookData.typeLabels[type] || type).toLowerCase())

  return labels.length > 1
    ? `${labels.slice(0, -1).join(', ')} or ${labels[labels.length - 1]}`
    : (labels[0] || '')
}

function renderConsignmentAddressSelectPage (section, req, res, locals = {}) {
  const sessionData = req.session.data
  const inferredAddressTypes = isInferredAddressTypesDesign(req, res)
  const sectionTypeLabel = (getAddressBookAddressTypeLabel(CONSIGNMENT_SECTION_ADDRESS_TYPE_MAP[section.id] || '') || '').toLowerCase()
  const inferredTypeFilter = inferredAddressTypes ? getInferredTypeFilter(section, req.query && req.query.type) : ''
  const searchQuery = locals.searchQuery != null ? locals.searchQuery : ''
  const successMessage = sessionData.consignmentAddressSuccessMessage || null

  if (successMessage) {
    delete sessionData.consignmentAddressSuccessMessage
  }

  const versionBasePath = getDesignReleaseBasePath(sessionData)

  return res.render('consignment-address-select', {
    backLink: '/roles-and-addresses',
    hubCancelHref: versionBasePath ? `${versionBasePath}/notification-hub` : '/notification-hub',
    notificationReference: sessionData.notificationReference || PROTOTYPE_NOTIFICATION_REFERENCE,
    sectionId: section.id,
    heading: (inferredAddressTypes && INFERRED_SECTION_HEADINGS[section.id]) || section.heading,
    introParagraphs: inferredAddressTypes ? getInferredIntroParagraphs(section, sessionData) : null,
    intro: inferredAddressTypes
      // Experimental version: its own wording where set, and a full stop at the end
      ? (INFERRED_SECTION_HINTS[section.id] || getConsignmentAddressSectionHint(section, sessionData).replace(/([^.])$/, '$1.'))
      : getConsignmentAddressSectionHint(section, sessionData),
    introList: section.hintList || null,
    formAction: section.path,
    formFieldName: section.formFieldName,
    inputIdPrefix: section.inputIdPrefix,
    searchInputId: section.searchInputId,
    addressResults: inferredAddressTypes
      ? buildInferredConsignmentAddressResults(section, searchQuery, sessionData, inferredTypeFilter)
      : buildConsignmentAddressResults(searchQuery, section.id, sessionData, section.path),
    inferredAddressTypes,
    inferredSectionTypeLabel: sectionTypeLabel,
    inferredSectionTypeArticle: /^[aeiou]/i.test(sectionTypeLabel) ? 'an' : 'a',
    inferredOtherTypesText: inferredAddressTypes ? getInferredOtherTypesText(section) : '',
    inferredTypeFilter,
    inferredTypeFilterItems: inferredAddressTypes ? buildInferredTypeFilterItems(section, inferredTypeFilter) : [],
    selectedAddressId: locals.selectedAddressId != null
      ? locals.selectedAddressId
      : sessionData[section.sessionAddressIdKey] || '',
    searchQuery,
    addAddressHref: isDesignRelease21SessionData(sessionData)
      ? `${section.path}/${consignmentAddAddressUsesLookup(section.id) ? 'find-address' : 'add-address'}`
      : `/address-book/add?from=${section.id}`,
    successMessage,
    data: sessionData,
    ...locals
  })
}

function getDefaultConsignmentAddressUses (sectionId) {
  // Current role is implied by the journey — do not preselect optional extra uses
  return []
}

function buildConsignmentSavedAddressTypes (sectionId, selectedAddressUses) {
  const sectionType = CONSIGNMENT_SECTION_ADDRESS_TYPE_MAP[sectionId]
  const types = []

  if (sectionType) {
    types.push(sectionType)
  }

  ;(selectedAddressUses || []).forEach((value) => {
    if (value && !types.includes(value)) {
      types.push(value)
    }
  })

  return types
}

function parseConsignmentAddressUses (rawValue, sectionId) {
  const allowedValues = new Set(getConsignmentAddressUseValuesForSection(sectionId))
  const values = Array.isArray(rawValue)
    ? rawValue
    : (rawValue ? [rawValue] : [])

  return values
    .map((value) => String(value || '').trim())
    .filter((value) => allowedValues.has(value))
}

// Postcode lookup for adding a UK address, following the GOV.UK "Addresses"
// pattern: enter a postcode, select an address from the list, then check the
// details. Every step offers "Enter address manually".
function formatUkPostcode (value) {
  const compact = String(value || '').toUpperCase().replace(/[^A-Z0-9]/g, '')

  if (compact.length < 5) {
    return compact
  }

  return `${compact.slice(0, -3)} ${compact.slice(-3)}`
}

function isUkPostcode (value) {
  return /^[A-Z]{1,2}\d[A-Z\d]? \d[A-Z]{2}$/.test(formatUkPostcode(value))
}

// Real registered office addresses at the postcode (Companies House data).
// None found means the user is asked to check the postcode or enter the
// address manually, the same as on the find an address pages.
function findPostcodeLookupAddresses (postcode) {
  return getPostcodeLookupAddresses(postcode)
}

function buildPostcodeLookupResultItems (postcode, selectedId, sourceAddresses) {
  const seen = new Set()

  return findPostcodeLookupAddresses(postcode, sourceAddresses)
    .map((address) => ({
      value: address.id,
      text: String(address.id).indexOf('ch-') === 0
        ? address.label
        : [
            address.manual.nameOrOrganisation,
            address.manual.addressLine1,
            address.manual.addressLine2,
            address.manual.townOrCity,
            postcode
          ].filter(Boolean).join(', '),
      checked: address.id === selectedId
    }))
    // The example data lists some addresses more than once
    .filter((item) => {
      if (seen.has(item.text)) {
        return false
      }

      seen.add(item.text)

      return true
    })
}

// Handles the "Find address" and "Continue" (address chosen) steps. Returns the
// page options for the next step, or null when the form is the final save.
function getAddAddressPostcodeLookupLocals (req, showAddressLookup, sourceAddresses) {
  const action = String((req.body && req.body.action) || '').trim()

  if (!showAddressLookup || (action !== 'find' && action !== 'choose')) {
    return null
  }

  const rawPostcode = String(req.body.addressPostcode || '').trim()
  const postcode = formatUkPostcode(rawPostcode)
  const setError = (key, text, href) => {
    req.session.data.errorList = [{ text, href }]
    req.session.data.errors = { [key]: { text } }
  }

  req.session.data.errorList = null
  req.session.data.errors = null

  if (!rawPostcode) {
    setError('addressPostcode', 'Enter a postcode', '#address-postcode')

    return { lookupStep: 'postcode', lookupPostcode: '' }
  }

  if (!isUkPostcode(rawPostcode)) {
    setError('addressPostcode', 'Enter a full UK postcode', '#address-postcode')

    return { lookupStep: 'postcode', lookupPostcode: rawPostcode }
  }

  const selectedId = String(req.body.addressBookLookupAddressId || '').trim()
  const selectedAddress = action === 'choose' ? getAddressDetailsFromLookup(selectedId) : null

  if (action === 'choose' && !selectedAddress) {
    setError('addressBookLookupAddressId', 'Select an address', '#address-result')
  }

  if (!selectedAddress) {
    const lookupResultItems = buildPostcodeLookupResultItems(postcode, '', sourceAddresses)

    if (!lookupResultItems.length) {
      setError(
        'addressPostcode',
        `No addresses found for ${postcode}. Check the postcode or enter the address manually`,
        '#address-postcode'
      )

      return { lookupStep: 'postcode', lookupPostcode: postcode }
    }

    return {
      lookupStep: 'results',
      lookupPostcode: postcode,
      lookupResultItems
    }
  }

  return {
    lookupStep: 'details',
    lookupPostcode: postcode,
    showManualAddress: true,
    selectedLookupAddressId: selectedId,
    manualAddress: {
      ...selectedAddress,
      postcode,
      country: 'United Kingdom',
      email: '',
      phone: ''
    }
  }
}

// The heading names the type of address being added, for example
// "Add an address for an importer"
function getConsignmentAddAddressHeading (sectionId) {
  const addressUse = CONSIGNMENT_SECTION_ADDRESS_TYPE_MAP[sectionId] || ''
  const label = addressUse ? getAddressBookAddressTypeLabel(addressUse) : ''

  if (!label) {
    return 'Add an address'
  }

  return `Add an address for ${/^[aeiou]/i.test(label) ? 'an' : 'a'} ${label.toLowerCase()}`
}

// "Enter address manually" links: the find an address pages send manual=true
function isManualAddressRequest (req) {
  const manual = req.query && req.query.manual

  return manual === '1' || manual === 'true'
}

function getAddAddressLookupStep (req, showAddressLookup, showManualAddress, locals = {}) {
  if (!showAddressLookup) {
    return ''
  }

  if (locals.lookupStep) {
    return locals.lookupStep
  }

  if (req.query && req.query.change === '1') {
    return 'postcode'
  }

  return (showManualAddress || isManualAddressRequest(req)) ? 'details' : 'postcode'
}

function renderConsignmentAddAddressPage (section, req, res, locals = {}) {
  const sessionData = req.session.data
  const inferredAddressTypes = isInferredAddressTypesDesign(req, res)
  const showAddressLookup = consignmentAddAddressUsesLookup(section.id)
  const manualAddress = locals.manualAddress || {
    nameOrOrganisation: '',
    addressLine1: '',
    addressLine2: '',
    townOrCity: '',
    county: '',
    postcode: '',
    country: showAddressLookup ? 'United Kingdom' : '',
    email: '',
    phone: ''
  }
  const versionBasePath = getDesignReleaseBasePath(sessionData)
  const sectionAddressUse = CONSIGNMENT_SECTION_ADDRESS_TYPE_MAP[section.id] || ''
  const defaultAddressUseLabel = sectionAddressUse
    ? getAddressBookAddressTypeLabel(sectionAddressUse)
    : (section.heading || 'this')
  const defaultAddressUseArticle = /^[aeiou]/i.test(defaultAddressUseLabel) ? 'an' : 'a'
  const showManualAddress = locals.showManualAddress != null
    ? locals.showManualAddress
    : Boolean(
      showAddressLookup && (
        manualAddress.addressLine1 ||
        locals.selectedLookupAddressId
      )
    )

  const lookupStep = getAddAddressLookupStep(req, showAddressLookup, showManualAddress, locals)

  return res.render('consignment-add-address', {
    backLink: showAddressLookup ? `${section.path}/find-address` : section.path,
    lookupStep,
    lookupPostcode: '',
    lookupResultItems: [],
    cancelHref: `${versionBasePath}/notification-hub`,
    formAction: `${section.path}/add-address`,
    sectionId: section.id,
    defaultAddressUseLabel,
    defaultAddressUseArticle,
    showAddressLookup,
    showManualAddress: showAddressLookup ? lookupStep === 'details' : showManualAddress,
    notificationReference: sessionData.notificationReference || PROTOTYPE_NOTIFICATION_REFERENCE,
    manualAddress,
    countryItems: showAddressLookup
      ? [{
        value: 'United Kingdom',
        text: 'United Kingdom',
        selected: true
      }]
      : [
        {
          value: '',
          text: 'Select one',
          selected: !manualAddress.country
        },
        ...buildAddressBookCountryItems(manualAddress.country)
      ],
    lookupAddressesJson: JSON.stringify(getUkLookupAddressesFor(locals.selectedLookupAddressId)),
    addressLookup: locals.addressLookup != null
      ? locals.addressLookup
      : '',
    selectedLookupAddressId: locals.selectedLookupAddressId != null
      ? locals.selectedLookupAddressId
      : '',
    addressUseGroups: inferredAddressTypes ? [] : getConsignmentAddressUseGroupsForSection(section.id),
    inferredAddressTypes,
    selectedAddressUses: locals.selectedAddressUses != null
      ? locals.selectedAddressUses
      : getDefaultConsignmentAddressUses(section.id),
    data: sessionData,
    ...locals,
    lookupStep,
    showManualAddress: showAddressLookup ? lookupStep === 'details' : showManualAddress
  })
}

function handleConsignmentAddAddressGet (section, req, res) {
  if (!isDesignRelease21SessionData(req.session.data)) {
    return res.redirect(`/address-book/add?from=${section.id}`)
  }

  ensurePrototypeNotificationReference(req.session.data)

  if (!isConsignmentAddressSectionActive(req.session.data, section.id)) {
    return res.redirect('/roles-and-addresses')
  }

  setAddressBookConsignmentReturn(req.session.data, section.id)

  req.session.data.errorList = null
  req.session.data.errors = null

  // A UK address starts on the find an address page; this page is the form
  // that follows it, with the chosen address filled in or empty for manual entry
  if (
    consignmentAddAddressUsesLookup(section.id) &&
    !getPostcodeLookupAddressById(req.query.foundAddressId) &&
    !isManualAddressRequest(req)
  ) {
    return res.redirect(`${section.path}/find-address`)
  }

  return renderConsignmentAddAddressPage(section, req, res, foundAddressLocals(req.query))
}

// What a UK address form opens with after the find an address page: the
// chosen address filled in, or the empty fields when the user asked to enter
// the address manually.
function foundAddressLocals (query = {}) {
  const found = getPostcodeLookupAddressById(query.foundAddressId)

  if (found) {
    return {
      manualAddress: { ...found.manual, email: '', phone: '' },
      selectedLookupAddressId: found.id,
      addressLookup: found.label,
      showManualAddress: true
    }
  }

  return (query.manual === 'true' || query.manual === '1') ? { showManualAddress: true } : {}
}

function mergeManualAddressFromLookupAndBody (lookupManualAddress, body, options = {}) {
  const parsedBody = parseAddressBookManualAddressBody(body)
  const merged = { ...(lookupManualAddress || {}) }

  Object.entries(parsedBody).forEach(([key, value]) => {
    if (value || !merged[key]) {
      merged[key] = value
    }
  })

  if (options.country) {
    merged.country = options.country
  }

  return merged
}

function handleConsignmentAddAddressPost (section, req, res) {
  if (!isDesignRelease21SessionData(req.session.data)) {
    return res.redirect(`/address-book/add?from=${section.id}`)
  }

  ensurePrototypeNotificationReference(req.session.data)

  if (!isConsignmentAddressSectionActive(req.session.data, section.id)) {
    return res.redirect('/roles-and-addresses')
  }

  const action = (req.body.action || 'select').trim()
  const showAddressLookup = consignmentAddAddressUsesLookup(section.id)
  const addressBookLookupAddressId = (req.body.addressBookLookupAddressId || '').trim()
  const lookupManualAddress = getAddressDetailsFromLookup(addressBookLookupAddressId)
  const manualAddress = mergeManualAddressFromLookupAndBody(
    lookupManualAddress,
    req.body,
    showAddressLookup ? { country: 'United Kingdom' } : {}
  )
  const selectedAddressUses = isInferredAddressTypesDesign(req, res)
    ? []
    : parseConsignmentAddressUses(req.body.addressUses, section.id)

  setAddressBookConsignmentReturn(req.session.data, section.id)

  const postcodeLookupLocals = getAddAddressPostcodeLookupLocals(req, showAddressLookup)

  if (postcodeLookupLocals) {
    return renderConsignmentAddAddressPage(section, req, res, postcodeLookupLocals)
  }

  const addressValidation = validateAddressBookManualAddress(manualAddress)

  if (addressValidation.errorList.length) {
    req.session.data.errorList = addressValidation.errorList
    req.session.data.errors = addressValidation.errors

    return renderConsignmentAddAddressPage(section, req, res, {
      manualAddress: addressValidation.value,
      selectedAddressUses,
      showManualAddress: showAddressLookup
        ? Boolean(
          manualAddress.addressLine1 ||
          req.body.manualAddressEntry ||
          addressBookLookupAddressId
        )
        : undefined,
      addressLookup: (req.body.addressLookup || '').trim(),
      selectedLookupAddressId: addressBookLookupAddressId
    })
  }

  req.session.data.errorList = null
  req.session.data.errors = null

  const addressTypes = buildConsignmentSavedAddressTypes(section.id, selectedAddressUses)

  if (action === 'return') {
    clearAddressBookConsignmentReturn(req.session.data)

    const { entry } = saveAddressBookEntry(req.session.data, addressValidation.value, {
      addressTypes,
      consignmentReturn: null
    })

    req.session.data.consignmentAddressSuccessMessage = formatAddressBookSuccessMessage(entry.name)

    return res.redirect(section.path)
  }

  saveAddressBookEntry(req.session.data, addressValidation.value, {
    addressTypes
  })

  return res.redirect('/roles-and-addresses')
}

function handleConsignmentAddressSelectGet (req, res) {
  const section = getSelectableConsignmentAddressSectionByPath(req.path)

  if (!section) {
    return res.status(404).send('Page not found')
  }

  ensurePrototypeNotificationReference(req.session.data)

  if (!isConsignmentAddressSectionActive(req.session.data, section.id)) {
    return res.redirect('/roles-and-addresses')
  }

  return renderConsignmentAddressSelectPage(section, req, res, {
    searchQuery: (req.query.search || '').trim()
  })
}

function handleConsignmentAddressSelectPost (req, res) {
  const section = getSelectableConsignmentAddressSectionByPath(req.path)

  if (!section) {
    return res.status(404).send('Page not found')
  }

  ensurePrototypeNotificationReference(req.session.data)

  if (!isConsignmentAddressSectionActive(req.session.data, section.id)) {
    return res.redirect('/roles-and-addresses')
  }

  const addressId = (req.body[section.formFieldName] || '').trim()
  const searchQuery = (req.body.search || '').trim()
  const inferredAddressTypes = isInferredAddressTypesDesign(req, res)
  const address = inferredAddressTypes
    ? getInferredConsignmentAddresses(section, req.session.data).find((item) => item.id === addressId)
    : getConsignmentAddressById(addressId, section.id, req.session.data)

  if (inferredAddressTypes && address && !address.hasSectionType) {
    const sectionType = CONSIGNMENT_SECTION_ADDRESS_TYPE_MAP[section.id]
    const tags = req.session.data.inferredAddressTypeTags || {}
    const label = (getAddressBookAddressTypeLabel(sectionType) || '').toLowerCase()

    tags[address.id] = [...new Set([...(tags[address.id] || []), sectionType])]
    req.session.data.inferredAddressTypeTags = tags
    req.session.data.consignmentAddressSuccessMessage = `${address.name} can now also be used as ${/^[aeiou]/i.test(label) ? 'an' : 'a'} ${label} in your address book`
  }

  if (!address) {
    req.session.data.errorList = null
    req.session.data.errors = null

    return res.redirect('/roles-and-addresses')
  }

  req.session.data.errorList = null
  req.session.data.errors = null
  req.session.data[section.sessionAddressIdKey] = address.id
  req.session.data[section.sessionAddressKey] = {
    name: address.name,
    addressLines: address.addressLines,
    country: address.country
  }

  if (isJourneySoftSaveAction(getJourneyFormAction(req))) {
    return res.redirect(getJourneySaveRedirect(getJourneyFormAction(req), '/roles-and-addresses', req.session.data))
  }

  return res.redirect('/roles-and-addresses')
}

function redirectIfNoArrivalDetails (req, res) {
  return false
}

function redirectIfTransitCountriesNotRequired (req, res) {
  if (!requiresTransitCountries(req.session.data)) {
    res.redirect('/notification-hub')
    return true
  }

  return false
}

function getArrivalDetailsContinuePath (sessionData) {
  return getNextJourneyPath('/arrival-details', sessionData)
}

const ARRIVAL_DATE_MONTH_NAMES = ['january', 'february', 'march', 'april', 'may', 'june', 'july', 'august', 'september', 'october', 'november', 'december']

function parseArrivalDisplayDate (value) {
  let trimmed = (value || '').trim()

  // Draft notifications opened from the dashboard store the date in words
  // ("14 December 2026"). Read it as the same date in the picker's format.
  const wordsMatch = trimmed.match(/^(\d{1,2}) ([A-Za-z]+) (\d{4})$/)
  if (wordsMatch) {
    const monthIndex = ARRIVAL_DATE_MONTH_NAMES.indexOf(wordsMatch[2].toLowerCase())
    if (monthIndex !== -1) {
      trimmed = `${Number(wordsMatch[1])}/${monthIndex + 1}/${wordsMatch[3]}`
    }
  }

  const match = trimmed.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/)

  if (!match) {
    return null
  }

  const day = Number(match[1])
  const month = Number(match[2])
  const year = Number(match[3])
  const date = new Date(year, month - 1, day)

  if (
    date.getFullYear() !== year ||
    date.getMonth() !== month - 1 ||
    date.getDate() !== day
  ) {
    return null
  }

  return trimmed
}

function formatArrivalPickerDate (date) {
  return `${date.getDate()}/${date.getMonth() + 1}/${date.getFullYear()}`
}

function startOfDay (date) {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate())
}

function getArrivalDatePickerBounds (referenceDate = new Date()) {
  const today = startOfDay(referenceDate)
  const minDate = new Date(today)
  minDate.setDate(minDate.getDate() - 7)
  const maxDate = new Date(today)
  maxDate.setMonth(maxDate.getMonth() + 6)

  return {
    minDate: formatArrivalPickerDate(minDate),
    maxDate: formatArrivalPickerDate(maxDate)
  }
}

function parseArrivalDisplayDateToDate (value) {
  const parsed = parseArrivalDisplayDate(value)

  if (!parsed) {
    return null
  }

  const match = parsed.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/)

  return new Date(Number(match[3]), Number(match[2]) - 1, Number(match[1]))
}

function isArrivalDateWithinAllowedRange (value, referenceDate = new Date()) {
  const date = parseArrivalDisplayDateToDate(value)

  if (!date) {
    return false
  }

  const bounds = getArrivalDatePickerBounds(referenceDate)
  const minDate = parseArrivalDisplayDateToDate(bounds.minDate)
  const maxDate = parseArrivalDisplayDateToDate(bounds.maxDate)

  return date >= minDate && date <= maxDate
}

function validateArrivalDetails (values) {
  const errors = {}
  const errorList = []

  // Soft validation: other arrival fields are optional to proceed, but means of
  // transport is required (it also drives whether transit countries are shown).
  if (!normaliseMeansOfTransport(values.meansOfTransport)) {
    errors.meansOfTransport = { text: 'Select a means of transport to the port of entry' }
    errorList.push({
      text: 'Select a means of transport to the port of entry',
      href: '#means-of-transport'
    })
  }

  return { errors, errorList }
}

function parseArrivalDetailsBody (body) {
  return {
    arrivalDateAtPort: (body.arrivalDateAtPort || '').trim(),
    portOfEntry: (body.portOfEntry || '').trim(),
    meansOfTransport: normaliseMeansOfTransport(body.meansOfTransport),
    transportIdentification: (body.transportIdentification || '').trim(),
    transportDocumentReference: (body.transportDocumentReference || '').trim()
  }
}

function renderArrivalDetailsPage (req, res) {
  const sessionData = req.session.data
  const arrivalDateBounds = getArrivalDatePickerBounds()
  const fromHub = isFromHub(req)
  const fromTemplateReview = isFromTemplateReview(req) || isEditingTemplateFromReview(sessionData)

  return res.render('arrival-details', {
    backLink: getJourneyBackLink(req, '/notification-hub'),
    fromHub,
    fromTemplateReview,
    notificationReference: sessionData.notificationReference || PROTOTYPE_NOTIFICATION_REFERENCE,
    ukAirportItemsJson: JSON.stringify(getUkAirportDisplayOptions()),
    meansOfTransportItems: buildMeansOfTransportItems(sessionData.meansOfTransport),
    arrivalDateMinDate: arrivalDateBounds.minDate,
    arrivalDateMaxDate: arrivalDateBounds.maxDate,
    data: sessionData
  })
}

function getTotalAnimalCount (sessionData) {
  const numberOfAnimals = sessionData.numberOfAnimals || {}
  const speciesIds = normalizeSelectedSpecies(sessionData.selectedSpecies)

  return speciesIds.reduce((total, speciesId) => {
    const value = Number(numberOfAnimals[speciesId])

    if (!Number.isFinite(value) || value < 1) {
      return total
    }

    return total + value
  }, 0)
}

function getTotalNetWeight (sessionData) {
  const value = Number(getGrossWeightValue(sessionData))

  return Number.isFinite(value) && value > 0 ? value : 0
}

function hasGerminalProductsOnly (sessionData) {
  const speciesIds = normalizeSelectedSpecies(sessionData.selectedSpecies)

  if (!speciesIds.length) {
    return false
  }

  return speciesIds.every((speciesId) => {
    const match = getSpeciesMatch(speciesId)

    return match && isGerminalProductCommodity(match.commodity)
  })
}

function formatNetWeightDisplay (totalWeight) {
  if (!Number.isFinite(totalWeight) || totalWeight <= 0) {
    return '0'
  }

  if (Number.isInteger(totalWeight)) {
    return String(totalWeight)
  }

  return String(Math.round(totalWeight * 1000) / 1000)
}

function formatReviewValueOrNa (value) {
  if (value == null || (typeof value === 'string' && !value.trim())) {
    return 'Not applicable'
  }

  return String(value).trim()
}

function isReviewValueEmpty (value) {
  return value == null ||
    value === '' ||
    value === 'Not applicable'
}

function blankReviewValueForMissingField (value) {
  return isReviewValueEmpty(value) ? '' : value
}

function mapReviewRowsForErrorCard (rows) {
  return (rows || []).map((row) => {
    const value = blankReviewValueForMissingField(row.value)
    const isMissing = value === ''

    return {
      ...row,
      value,
      isMissing
    }
  })
}

function applyMissingFieldDisplayToErrorCard (card) {
  if (!card || !card.hasError) {
    return card
  }

  const nextCard = {
    ...card,
    rows: mapReviewRowsForErrorCard(card.rows)
  }

  if (Array.isArray(card.sections)) {
    nextCard.sections = card.sections.map((section) => ({
      ...section,
      rows: mapReviewRowsForErrorCard(section.rows)
    }))
  }

  if (card.permanentAddressSection) {
    nextCard.permanentAddressSection = {
      ...card.permanentAddressSection,
      rows: mapReviewRowsForErrorCard(card.permanentAddressSection.rows)
    }
  }

  if (Array.isArray(card.documents)) {
    nextCard.documents = card.documents.map((document) => ({
      ...document,
      rows: mapReviewRowsForErrorCard(document.rows)
    }))
  }

  if (Array.isArray(card.packagingRows)) {
    nextCard.packagingRows = mapReviewRowsForErrorCard(card.packagingRows)
  }

  return nextCard
}

function applyMissingFieldDisplayToReviewViewModel (viewModel) {
  return {
    ...viewModel,
    aboutConsignment: {
      ...viewModel.aboutConsignment,
      importDetailsCard: applyMissingFieldDisplayToErrorCard(viewModel.aboutConsignment.importDetailsCard),
      animalDetailsCard: applyMissingFieldDisplayToErrorCard(viewModel.aboutConsignment.animalDetailsCard),
      importReasonCard: applyMissingFieldDisplayToErrorCard(viewModel.aboutConsignment.importReasonCard)
    },
    descriptionOfGoods: {
      ...viewModel.descriptionOfGoods,
      commodityDetailsCard: applyMissingFieldDisplayToErrorCard(viewModel.descriptionOfGoods.commodityDetailsCard),
      additionalAnimalDetailsCard: applyMissingFieldDisplayToErrorCard(
        viewModel.descriptionOfGoods.additionalAnimalDetailsCard
      ),
      speciesSections: (viewModel.descriptionOfGoods.speciesSections || [])
        .map((section) => applyMissingFieldDisplayToErrorCard(section))
    },
    movement: {
      ...viewModel.movement,
      arrivalDetailsCard: applyMissingFieldDisplayToErrorCard(viewModel.movement.arrivalDetailsCard),
      transitCountriesCard: applyMissingFieldDisplayToErrorCard(viewModel.movement.transitCountriesCard),
      transportDetailsCard: applyMissingFieldDisplayToErrorCard(viewModel.movement.transportDetailsCard)
    },
    addresses: {
      ...viewModel.addresses,
      rolesCard: applyMissingFieldDisplayToErrorCard(viewModel.addresses.rolesCard)
    },
    contactAddress: {
      ...viewModel.contactAddress,
      contactAddressCard: applyMissingFieldDisplayToErrorCard(viewModel.contactAddress.contactAddressCard)
    },
    documents: {
      ...viewModel.documents,
      uploadedDocumentsCard: applyMissingFieldDisplayToErrorCard(viewModel.documents.uploadedDocumentsCard)
    }
  }
}

function formatAddressForReviewValue (address) {
  const formatted = formatConsignmentAddressForDisplay(address)

  if (!formatted) {
    return 'Not applicable'
  }

  return {
    isAddress: true,
    name: formatted.name,
    lines: formatted.lines
  }
}

function formatContactAddressForReviewValue (sessionData) {
  const lines = (sessionData.contactAddress || '')
    .split('\n')
    .map((line) => line.trim())
    .filter(Boolean)

  if (!lines.length) {
    return 'Not applicable'
  }

  if (lines.length === 1) {
    return {
      isAddress: true,
      name: lines[0],
      lines: []
    }
  }

  return {
    isAddress: true,
    name: lines[0],
    lines: lines.slice(1)
  }
}

function formatCommaSeparatedAddressForReviewValue (addressString) {
  const parts = (addressString || '')
    .split(',')
    .map((part) => part.trim())
    .filter(Boolean)

  if (!parts.length) {
    return 'Not applicable'
  }

  if (parts.length === 1) {
    return parts[0]
  }

  return {
    isAddress: true,
    lines: parts
  }
}

function getTransporterCountryLabel (sessionData) {
  const approvalNumber = sessionData.transporter?.approvalNumber || ''

  if (approvalNumber.startsWith('UK/')) {
    return 'United Kingdom'
  }

  if (approvalNumber.startsWith('DK/')) {
    return 'Denmark'
  }

  if (approvalNumber.startsWith('PT/')) {
    return 'Portugal'
  }

  if (approvalNumber.startsWith('RO/')) {
    return 'Romania'
  }

  if (approvalNumber.startsWith('IE/')) {
    return 'Republic of Ireland'
  }

  if (approvalNumber.startsWith('SK/')) {
    return 'Slovakia'
  }

  if (approvalNumber.startsWith('FI/')) {
    return 'Finland'
  }

  return 'Not applicable'
}

function getReviewAnimalDetailsCommodityCodes (sessionData) {
  const codes = []
  const seenCommodityIds = new Set()

  normalizeSelectedSpecies(sessionData.selectedSpecies).forEach((speciesId) => {
    const match = getSpeciesMatch(speciesId)

    if (!match) {
      return
    }

    if (isOtherLiveMammalsCommodityCode(match.commodity)) {
      codes.push(match.commodity.code)
      return
    }

    if (!seenCommodityIds.has(match.commodity.id)) {
      seenCommodityIds.add(match.commodity.id)
      codes.push(match.commodity.code)
    }
  })

  return codes.join(', ')
}

function getReviewAnimalDetailsCommonNames (sessionData) {
  const names = []
  const seenCommodityIds = new Set()

  normalizeSelectedSpecies(sessionData.selectedSpecies).forEach((speciesId) => {
    const match = getSpeciesMatch(speciesId)

    if (!match) {
      return
    }

    if (isOtherLiveMammalsCommodityCode(match.commodity)) {
      names.push(getSpeciesCommonName(match))
      return
    }

    if (!seenCommodityIds.has(match.commodity.id)) {
      seenCommodityIds.add(match.commodity.id)
      names.push(match.commodity.name)
    }
  })

  return names.join(', ')
}

function formatCommodityCodeWithCommonName (code, name) {
  const commodityCode = String(code || '').trim()
  const commonName = String(name || '').trim()
  const hasCode = commodityCode && commodityCode !== 'Not applicable' && commodityCode.toUpperCase() !== 'N/A'
  const hasName = commonName && commonName !== 'Not applicable' && commonName.toUpperCase() !== 'N/A'

  if (hasCode && hasName) {
    return `${commodityCode} (${commonName})`
  }

  if (hasCode) {
    return commodityCode
  }

  if (hasName) {
    return commonName
  }

  return 'Not applicable'
}

function getReviewAnimalDetailsCommodityCodeAndNames (sessionData) {
  const pairs = []
  const seenCommodityIds = new Set()

  normalizeSelectedSpecies(sessionData.selectedSpecies).forEach((speciesId) => {
    const match = getSpeciesMatch(speciesId)

    if (!match) {
      return
    }

    if (isOtherLiveMammalsCommodityCode(match.commodity)) {
      pairs.push({
        code: match.commodity.code,
        name: getSpeciesCommonName(match)
      })
      return
    }

    if (!seenCommodityIds.has(match.commodity.id)) {
      seenCommodityIds.add(match.commodity.id)
      pairs.push({
        code: match.commodity.code,
        name: match.commodity.name
      })
    }
  })

  if (!pairs.length) {
    return 'Not applicable'
  }

  return pairs
    .map((pair) => formatCommodityCodeWithCommonName(pair.code, pair.name))
    .join(', ')
}

// The species name on the review page. The updated versions show it as the
// commodity and identification details pages do: the common name first where
// there is one, and the Latin name as it is written in the data ("Gallus
// gallus"). The older versions capitalise every word of the Latin name.
function getReviewSpeciesLabel (match, sessionData) {
  if (hasJourneyUpdates(sessionData) && match.species.label) {
    return getIdentificationSpeciesLabel(match, sessionData)
  }

  return toTitleCaseLabel(match.species.label || match.species.commonName)
}

function getSelectedSpeciesLabelsForReview (sessionData) {
  return normalizeSelectedSpecies(sessionData.selectedSpecies)
    .map((speciesId) => {
      const match = getSpeciesMatch(speciesId)

      if (!match) {
        return null
      }

      return getReviewSpeciesLabel(match, sessionData)
    })
    .filter(Boolean)
    .join(', ')
}

function buildGerminalReviewIdentification (sessionData, speciesId, readOnly) {
  const fields = getIdentifierFieldsForSpecies(speciesId, sessionData)

  if (!fields.length) {
    return null
  }

  const saved = (getAnimalIdentifiers(sessionData)[speciesId] || [])[0] || {}

  return {
    details: fields.map((field) => ({
      key: field.label,
      value: formatReviewValueOrNa(saved[field.id])
    })),
    changeHref: readOnly ? null : '/animal-identification-details'
  }
}

function buildReviewSpeciesSections (sessionData) {
  return normalizeSelectedSpecies(sessionData.selectedSpecies)
    .filter((speciesId) => getIdentifierFieldsForSpecies(speciesId, sessionData).length > 0)
    .map((speciesId, index) => {
      const match = getSpeciesMatch(speciesId)
      const speciesLabel = match
        ? getReviewSpeciesLabel(match, sessionData)
        : 'Species'
      const panel = getSpeciesIdentificationState(sessionData, speciesId)
      let animalTable = null

      if (panel && panel.savedAnimalsTable && panel.savedAnimalsTable.rows.length) {
        animalTable = {
          headers: panel.savedAnimalsTable.head
            .map((column) => column.text)
            .filter(Boolean),
          rows: panel.savedAnimalsTable.rows.map((row) => ({
            label: row[0].text,
            values: row.slice(1, -1).map((cell) => cell.text)
          }))
        }
      }

      return {
        id: `review-species-${index + 1}`,
        speciesId,
        title: speciesLabel,
        changeHref: getIdentifierFieldsForSpecies(speciesId, sessionData).length
          ? '/animal-identification-details'
          : '/consignment-details',
        rows: [],
        animalTable,
        packagingRows: null,
        ...reviewSpeciesCardErrorState(sessionData, speciesId, speciesLabel)
      }
    })
}

// Design release 1 (as built): the review page groups the goods by commodity
// code, with each species' quantities and identification table inside the card
function buildAsBuiltReviewCommodityCards (sessionData) {
  const speciesSections = buildReviewSpeciesSections(sessionData)
  const cards = []

  getConsignmentSpeciesEntries(sessionData).forEach((entry) => {
    const match = getSpeciesMatch(entry.speciesId)
    let card = cards.find((item) => item.code === entry.commodityCode)

    if (!card) {
      card = {
        id: `review-commodity-${cards.length + 1}`,
        code: entry.commodityCode,
        changeHref: '/consignment-details',
        species: []
      }
      cards.push(card)
    }

    const section = speciesSections.find((item) => item.speciesId === entry.speciesId)

    card.species.push({
      label: (match && match.species.label) || entry.commonName,
      numberOfAnimals: formatReviewValueOrNa(entry.numberOfAnimals),
      numberOfPackages: formatReviewValueOrNa(entry.numberOfPackages),
      numberOfAnimalsChangeHref: '/consignment-details',
      identificationChangeHref: '/animal-identification-details',
      animalTable: section ? section.animalTable : null,
      errorMessage: section ? section.errorMessage : null
    })
  })

  return cards
}

function buildReviewCommoditySections (sessionData) {
  return getConsignmentSpeciesEntries(sessionData)
    .map((entry) => {
      const rows = [
        {
          key: 'Commodity code',
          value: formatCommodityCodeWithCommonName(entry.commodityCode, entry.commonName)
        }
      ]

      if (entry.isGerminalProduct) {
        rows.push({
          key: GERMINAL_QUANTITY_LABEL,
          value: formatReviewValueOrNa(entry.numberOfPackages)
        })
        rows.push({
          key: 'Number of packages',
          value: formatReviewValueOrNa(entry.germinalPackages)
        })
      } else {
        rows.push({
          key: 'Number of animals',
          value: formatReviewValueOrNa(entry.numberOfAnimals)
        })

        if (entry.showPackaging) {
          entry.packagingFields.forEach((field) => {
            rows.push({
              key: field.label,
              value: formatReviewValueOrNa(field.value)
            })
          })
        }
      }

      return {
        title: entry.commonName,
        rows
      }
    })
}

function getSpeciesReviewCardErrorMessage (sessionData, speciesId, speciesLabel) {
  if (isSpeciesIdentifiersComplete(sessionData, speciesId)) {
    return null
  }

  const speciesName = speciesLabel.toLowerCase()
  const match = getSpeciesMatch(speciesId)
  const isGerminalProduct = match && isGerminalProductCommodity(match.commodity)

  if (!isSpeciesConsignmentComplete(sessionData, speciesId)) {
    return isGerminalProduct
      ? `Enter the quantity for ${speciesName}`
      : `Enter the number of animals for ${speciesName}`
  }

  return `Complete identification details for ${speciesName}`
}

function getSpeciesMinimumIdentifierReviewErrorMessage (sessionData, speciesId, speciesLabel) {
  if (hasAtLeastOneAnimalIdentifierForSpecies(sessionData, speciesId)) {
    return null
  }

  const speciesName = speciesLabel.toLowerCase()
  const match = getSpeciesMatch(speciesId)
  const isGerminalProduct = match && isGerminalProductCommodity(match.commodity)

  if (!isSpeciesConsignmentComplete(sessionData, speciesId)) {
    return isGerminalProduct
      ? `Enter the quantity for ${speciesName}`
      : `Enter the number of animals for ${speciesName}`
  }

  return `Enter at least 1 animal identifier for ${speciesName}`
}

function reviewSpeciesCardErrorState (sessionData, speciesId, speciesLabel) {
  if (!requiresAnimalIdentifiersForSubmit(sessionData)) {
    return { hasError: false, errorMessage: null }
  }

  const errorMessage = getSpeciesMinimumIdentifierReviewErrorMessage(sessionData, speciesId, speciesLabel)

  if (!errorMessage) {
    return { hasError: false, errorMessage: null }
  }

  return {
    hasError: true,
    errorMessage
  }
}

function reviewCardErrorState (isComplete, title) {
  if (isComplete) {
    return { hasError: false, errorMessage: null }
  }

  return {
    hasError: true,
    errorMessage: `Complete ${title.toLowerCase()}`
  }
}

function isSpeciesConsignmentComplete (sessionData, speciesId) {
  const total = getIdentificationEntryCount(sessionData, speciesId)

  return total >= 1
}

function isSpeciesIdentifiersComplete (sessionData, speciesId) {
  const fields = getIdentifierFieldsForSpecies(speciesId, sessionData)

  if (fields.length === 0) {
    return true
  }

  const total = getIdentificationEntryCount(sessionData, speciesId)

  if (!total) {
    return false
  }

  if (isGerminalIdentifierSpecies(speciesId)) {
    return hasSavedGerminalIdentifierEntry(sessionData, speciesId)
  }

  const speciesSaved = getAnimalIdentifiers(sessionData)[speciesId] || []

  if (speciesSaved.length < total) {
    return false
  }

  return speciesSaved.every((animal) => isAnimalIdentifierEntryComplete(animal, fields))
}

function hasSpeciesReviewCardComplete (sessionData, speciesId) {
  return isSpeciesIdentifiersComplete(sessionData, speciesId)
}

function hasAdditionalAnimalDetailsReviewComplete (sessionData) {
  return hasAdditionalAnimalDetailsComplete(sessionData)
}

function buildReviewErrorList (cards) {
  return cards
    .filter((card) => card && card.hasError)
    .map((card) => ({
      text: card.errorMessage,
      href: `#${card.id}`
    }))
}

function hasReviewNotificationComplete (sessionData) {
  if (!hasOriginDetails(sessionData)) {
    return false
  }

  if (!hasCommoditySelection(sessionData)) {
    return false
  }

  if (!hasConsignmentDetails(sessionData)) {
    return false
  }

  if (!hasGrossWeightComplete(sessionData)) {
    return false
  }

  if (!hasAdditionalAnimalDetailsComplete(sessionData)) {
    return false
  }

  if (!hasImportReasonComplete(sessionData)) {
    return false
  }

  if (!hasArrivalDetailsComplete(sessionData)) {
    return false
  }

  if (!hasTransportDetailsComplete(sessionData)) {
    return false
  }

  if (!hasConsignmentAddressesComplete(sessionData)) {
    return false
  }

  // Documents remain optional. Animal identifiers are optional unless multiple
  // species are selected, in which case at least one identifier is required per species.
  if (!hasMinimumAnimalIdentifiersForSubmit(sessionData)) {
    return false
  }

  return true
}

function hasNotificationComplete (sessionData) {
  return hasReviewNotificationComplete(sessionData) &&
    (omitsContactAddressQuestion(sessionData) || hasContactAddress(sessionData))
}

function getReviewNotificationViewModel (sessionData) {
  const additionalConfig = getAdditionalAnimalDetailsConfig(sessionData)
  const transporter = sessionData.transporter || {}
  const importDetailsRows = [
    {
      key: 'Country of origin',
      value: formatReviewValueOrNa(sessionData.countryOfOrigin)
    },
    {
      key: 'Region of origin code',
      value: formatReviewValueOrNa(sessionData.regionOfOriginCode)
    },
    {
      key: 'Internal reference number',
      value: formatReviewValueOrNa(sessionData.internalReference)
    }
  ]
  let animalDetailsRows = [
    {
      key: 'Commodity code',
      value: getReviewAnimalDetailsCommodityCodeAndNames(sessionData)
    },
    {
      key: 'Species',
      value: formatReviewValueOrNa(getSelectedSpeciesLabelsForReview(sessionData))
    }
  ]

  // Design release 1 (as built) lists the codes, common names and species separately
  if (sessionData._isDesignRelease1BuiltVersion) {
    const builtEntries = getConsignmentSpeciesEntries(sessionData)
    const unique = (values) => values.filter((value, index) => value && values.indexOf(value) === index)

    animalDetailsRows = [
      {
        key: 'Commodity code',
        value: formatReviewValueOrNa(unique(builtEntries.map((entry) => entry.commodityCode)).join(', '))
      },
      {
        key: 'Common name',
        value: formatReviewValueOrNa(unique(builtEntries.map((entry) => entry.commonName)).join(', '))
      },
      {
        key: 'Species',
        value: formatReviewValueOrNa(unique(builtEntries.map((entry) => {
          const match = getSpeciesMatch(entry.speciesId)
          return (match && match.species.label) || entry.commonName
        })).join(', '))
      }
    ]
  }
  const commoditySections = buildReviewCommoditySections(sessionData)
  const importReasonRows = [{
    key: 'Main import reason',
    value: formatReviewValueOrNa(sessionData.importReason)
  }]

  const additionalAnimalRows = []

  if (additionalConfig.showCertificationPurposeQuestion || hasGerminalProductsOnly(sessionData)) {
    additionalAnimalRows.push({
      key: 'Certified for',
      value: hasGerminalProductsOnly(sessionData)
        ? 'Germinal products'
        : formatReviewValueOrNa(sessionData.certificationPurpose)
    })
  }

  if (additionalConfig.showUnweanedQuestion) {
    additionalAnimalRows.push({
      key: 'Includes unweaned animals',
      value: formatReviewValueOrNa(sessionData.unweanedAnimals)
    })
  }

  if (sessionData.importReason === 'Internal market') {
    importReasonRows.push({
      key: 'Purpose in the market',
      value: formatReviewValueOrNa(sessionData.internalMarketPurpose)
    })
  }

  if (sessionData.importReason === 'Transhipment or onward travel') {
    importReasonRows.push({
      key: 'Destination country',
      value: formatReviewValueOrNa(sessionData.transhipmentDestinationCountry)
    })
  }

  if (sessionData.importReason === 'Transit') {
    importReasonRows.push({
      key: 'Exit border control post',
      value: formatReviewValueOrNa(sessionData.transitExitBorderControlPost)
    })
    importReasonRows.push({
      key: 'Destination country',
      value: formatReviewValueOrNa(sessionData.transitDestinationCountry)
    })
  }

  if (sessionData.importReason === 'Temporary admission horses') {
    importReasonRows.push({
      key: 'Exit date',
      value: formatReviewValueOrNa(sessionData.temporaryAdmissionExitDate)
    })
    importReasonRows.push({
      key: 'Port of exit',
      value: formatReviewValueOrNa(sessionData.temporaryAdmissionPortOfExit)
    })
  }

  const arrivalDetailsRows = [
    {
      key: 'Port of entry',
      value: formatReviewValueOrNa(sessionData.portOfEntry)
    }
  ]

  if (!isDesignRelease21TemplateCreate(sessionData)) {
    arrivalDetailsRows.push({
      // Design release 1 (as built) uses the build's wording for this row
      key: sessionData._isDesignRelease1BuiltVersion ? 'Arrival date at port of entry' : 'Arrival date at destination',
      value: formatReviewValueOrNa(sessionData.arrivalDateAtPort)
    })
  }

  arrivalDetailsRows.push({
    key: 'Means of transport to the port of entry',
    value: formatReviewValueOrNa(normaliseMeansOfTransport(sessionData.meansOfTransport) || sessionData.meansOfTransport)
  })

  arrivalDetailsRows.push(
    {
      key: 'Transport identification',
      value: formatReviewValueOrNa(sessionData.transportIdentification)
    },
    {
      key: 'Transport document reference',
      value: formatReviewValueOrNa(sessionData.transportDocumentReference)
    }
  )

  const rolesRows = getSessionConsignmentAddressSections(sessionData).flatMap((section) => {
    if (section.isPermanentAddress) {
      return []
    }

    if (section.isCph) {
      return [{
        key: section.heading,
        value: formatReviewValueOrNa(sessionData[section.sessionCphKey])
      }]
    }

    return [{
      key: section.heading,
      value: formatAddressForReviewValue(sessionData[section.sessionAddressKey])
    }]
  })

  const permanentAddressSection = getSessionConsignmentAddressSections(sessionData)
    .some((section) => section.isPermanentAddress)
    ? {
      title: 'Permanent address',
      rows: buildPermanentAddressReviewRows(sessionData)
    }
    : null

  const uploadedDocuments = ensureUploadedDocuments(sessionData).map((document, index) => ({
    title: `Document ${index + 1}`,
    rows: [
      {
        key: 'Document reference',
        value: formatReviewValueOrNa(document.documentReference)
      },
      {
        key: 'Document type',
        value: formatReviewValueOrNa(getUploadedDocumentTypeLabel(document, sessionData))
      },
      {
        key: 'Date of issue',
        value: formatReviewValueOrNa(document.dateOfIssue)
      },
      {
        key: 'Attachment',
        value: formatReviewValueOrNa(document.fileName)
      }
    ]
  }))

  return {
    notificationReference: sessionData.notificationReference || PROTOTYPE_NOTIFICATION_REFERENCE,
    aboutConsignment: {
      importDetailsCard: {
        id: 'review-import-details',
        title: 'Origin of import',
        changeHref: '/origin-of-the-import',
        rows: importDetailsRows,
        ...reviewCardErrorState(hasOriginDetails(sessionData), 'Origin of import')
      },
      animalDetailsCard: {
        id: 'review-animal-details',
        title: 'What are you importing?',
        changeHref: '/what-are-you-importing',
        rows: animalDetailsRows,
        ...reviewCardErrorState(hasCommoditySelection(sessionData), 'What are you importing?')
      },
      importReasonCard: {
        id: 'review-import-reason',
        title: 'Main import reason',
        changeHref: '/reason-for-import',
        rows: importReasonRows,
        ...reviewCardErrorState(hasImportReasonComplete(sessionData), 'Main import reason')
      }
    },
    descriptionOfGoods: {
      commodityDetailsCard: {
        id: 'review-commodity-details',
        title: 'Commodity details',
        changeHref: '/consignment-details',
        sections: commoditySections,
        ...reviewCardErrorState(hasConsignmentDetails(sessionData), 'Commodity details')
      },
      additionalAnimalDetailsCard: additionalAnimalRows.length
        ? {
          id: 'review-additional-animal-details',
          title: 'Additional details',
          changeHref: requiresAdditionalAnimalDetailsPage(sessionData)
            ? '/additional-animal-details'
            : null,
          rows: additionalAnimalRows,
          ...reviewCardErrorState(hasAdditionalAnimalDetailsComplete(sessionData), 'Additional details')
        }
        : null,
      speciesSections: buildReviewSpeciesSections(sessionData),
      // Used only by Design release 1 (as built): one card for each commodity code
      builtCommodityCards: buildAsBuiltReviewCommodityCards(sessionData)
    },
    movement: {
      arrivalDetailsCard: {
        id: 'review-arrival-details',
        title: 'Arrival details',
        changeHref: '/arrival-details',
        rows: arrivalDetailsRows,
        ...reviewCardErrorState(hasArrivalDetailsComplete(sessionData), 'Arrival details')
      },
      transitCountriesCard: requiresTransitCountries(sessionData) ? {
        id: 'review-transit-countries',
        title: 'Transit countries',
        changeHref: '/transit-countries',
        rows: [{
          key: 'Countries that the consignment will travel through',
          value: formatReviewValueOrNa(normalizeTransitCountries(sessionData.transitCountries).join(', '))
        }],
        // Transit countries are optional for submission.
        ...reviewCardErrorState(true, 'Transit countries')
      } : null,
      transportDetailsCard: {
        id: 'review-transport-details',
        title: 'Transport details',
        changeHref: '/transporter',
        rows: [
          {
            key: 'Name',
            value: formatReviewValueOrNa(transporter.name)
          },
          {
            key: 'Address',
            value: formatCommaSeparatedAddressForReviewValue(transporter.address)
          },
          {
            key: 'Country',
            value: getTransporterCountryLabel(sessionData)
          },
          {
            key: 'Approval number',
            value: formatReviewValueOrNa(transporter.approvalNumber)
          },
          {
            key: 'Type',
            value: formatReviewValueOrNa(transporter.type)
          }
        ],
        ...reviewCardErrorState(hasTransportDetailsComplete(sessionData), 'Transport details')
      }
    },
    addresses: {
      rolesCard: {
        id: 'review-roles-and-addresses',
        title: 'Consignment addresses',
        changeHref: '/roles-and-addresses',
        rows: rolesRows,
        permanentAddressSection,
        ...reviewCardErrorState(hasConsignmentAddressesComplete(sessionData), 'Consignment addresses')
      }
    },
    contactAddress: {
      contactAddressCard: {
        id: 'review-contact-address',
        title: 'Contact address for this consignment',
        changeHref: '/contact-address-for-consignment?from=review',
        rows: [{
          key: 'Contact address',
          value: formatContactAddressForReviewValue(sessionData)
        }],
        ...reviewCardErrorState(
          isRound2TestingSessionData(sessionData) || hasContactAddress(sessionData),
          'Contact address for this consignment'
        )
      }
    },
    documents: {
      uploadedDocumentsCard: {
        id: 'review-uploaded-documents',
        title: 'Uploaded documents',
        changeHref: '/upload-documents?from=review',
        documents: uploadedDocuments,
        // Documents are optional for submission.
        ...reviewCardErrorState(true, 'Uploaded documents')
      }
    }
  }
}

function getReviewNotificationViewModelWithErrors (sessionData) {
  const viewModel = applyMissingFieldDisplayToReviewViewModel(
    getReviewNotificationViewModel(sessionData)
  )
  const errorList = buildReviewErrorList([
    viewModel.aboutConsignment.importDetailsCard,
    viewModel.aboutConsignment.animalDetailsCard,
    viewModel.aboutConsignment.importReasonCard,
    viewModel.descriptionOfGoods.commodityDetailsCard,
    ...viewModel.descriptionOfGoods.speciesSections,
    viewModel.descriptionOfGoods.additionalAnimalDetailsCard,
    viewModel.movement.arrivalDetailsCard,
    viewModel.movement.transportDetailsCard,
    viewModel.addresses.rolesCard,
    ...((isDesignRelease21SessionData(sessionData) || omitsContactAddressQuestion(sessionData)) ? [] : [viewModel.contactAddress.contactAddressCard])
  ])

  return {
    ...viewModel,
    errorList
  }
}

function applyReadOnlyReviewViewModel (viewModel) {
  const stripCard = (card) => {
    if (!card) {
      return card
    }

    return {
      ...card,
      changeHref: null,
      hasError: false,
      errorMessage: null
    }
  }

  return {
    ...viewModel,
    errorList: [],
    aboutConsignment: {
      importDetailsCard: stripCard(viewModel.aboutConsignment.importDetailsCard),
      animalDetailsCard: stripCard(viewModel.aboutConsignment.animalDetailsCard),
      importReasonCard: stripCard(viewModel.aboutConsignment.importReasonCard)
    },
    descriptionOfGoods: {
      commodityDetailsCard: stripCard(viewModel.descriptionOfGoods.commodityDetailsCard),
      additionalAnimalDetailsCard: stripCard(viewModel.descriptionOfGoods.additionalAnimalDetailsCard),
      speciesSections: viewModel.descriptionOfGoods.speciesSections.map(stripCard)
    },
    movement: {
      arrivalDetailsCard: stripCard(viewModel.movement.arrivalDetailsCard),
      transitCountriesCard: stripCard(viewModel.movement.transitCountriesCard),
      transportDetailsCard: stripCard(viewModel.movement.transportDetailsCard)
    },
    addresses: {
      rolesCard: stripCard(viewModel.addresses.rolesCard)
    },
    contactAddress: {
      contactAddressCard: stripCard(viewModel.contactAddress.contactAddressCard)
    },
    documents: {
      uploadedDocumentsCard: stripCard(viewModel.documents.uploadedDocumentsCard)
    }
  }
}

function clearReviewViewModelErrors (viewModel) {
  const clearCard = (card) => {
    if (!card) {
      return card
    }

    return {
      ...card,
      hasError: false,
      errorMessage: null
    }
  }

  return {
    ...viewModel,
    errorList: [],
    aboutConsignment: {
      importDetailsCard: clearCard(viewModel.aboutConsignment.importDetailsCard),
      animalDetailsCard: clearCard(viewModel.aboutConsignment.animalDetailsCard),
      importReasonCard: clearCard(viewModel.aboutConsignment.importReasonCard)
    },
    descriptionOfGoods: {
      commodityDetailsCard: clearCard(viewModel.descriptionOfGoods.commodityDetailsCard),
      additionalAnimalDetailsCard: clearCard(viewModel.descriptionOfGoods.additionalAnimalDetailsCard),
      speciesSections: (viewModel.descriptionOfGoods.speciesSections || []).map(clearCard)
    },
    movement: {
      arrivalDetailsCard: clearCard(viewModel.movement.arrivalDetailsCard),
      transitCountriesCard: clearCard(viewModel.movement.transitCountriesCard),
      transportDetailsCard: clearCard(viewModel.movement.transportDetailsCard)
    },
    addresses: {
      rolesCard: clearCard(viewModel.addresses.rolesCard)
    },
    contactAddress: {
      contactAddressCard: clearCard(viewModel.contactAddress.contactAddressCard)
    },
    documents: {
      uploadedDocumentsCard: clearCard(viewModel.documents.uploadedDocumentsCard)
    }
  }
}

function buildDesignRelease2CommodityCards (sessionData, speciesSections, readOnly, reviewVariant = 'journey') {
  const grouped = new Map()

  getConsignmentSpeciesEntries(sessionData).forEach((entry) => {
    const cardKey = entry.commodityId || entry.commodityCode

    if (!grouped.has(cardKey)) {
      grouped.set(cardKey, {
        id: `review-commodity-${cardKey}`,
        title: `${entry.commodityName || entry.commonName} (${entry.commodityCode})`,
        changeHref: readOnly ? null : '/consignment-details',
        hasError: false,
        errorMessage: null,
        speciesBlocks: []
      })
    }

    const rows = entry.isGerminalProduct
      ? [{
        key: GERMINAL_QUANTITY_LABEL,
        value: formatReviewValueOrNa(entry.numberOfPackages)
      }, {
        key: 'Number of packages',
        value: formatReviewValueOrNa(entry.germinalPackages)
      }]
      : [{
        key: 'Number of animals',
        value: formatReviewValueOrNa(entry.numberOfAnimals)
      }]

    if (!entry.isGerminalProduct && entry.showPackaging) {
      entry.packagingFields.forEach((field) => {
        rows.push({
          key: field.label,
          value: formatReviewValueOrNa(field.value)
        })
      })
    }

    const match = getSpeciesMatch(entry.speciesId)
    const speciesLabel = match
      ? getReviewSpeciesLabel(match, sessionData)
      : entry.commonName
    const speciesSection = speciesSections.find((section) => section.speciesId
      ? section.speciesId === entry.speciesId
      : section.title === speciesLabel)
    const requiresIdentifiers = getIdentifierFieldsForSpecies(entry.speciesId, sessionData).length > 0
    const hasIdentifiers = hasAtLeastOneAnimalIdentifierForSpecies(sessionData, entry.speciesId)
    const identificationError = reviewVariant === 'action-required' && requiresIdentifiers && !hasIdentifiers
      ? {
        hasError: true,
        errorMessage: 'Enter a minimum of 1 identifier'
      }
      : null

    const identification = identificationError
      ? null
      : (entry.isGerminalProduct
        ? buildGerminalReviewIdentification(sessionData, entry.speciesId, readOnly)
        : (speciesSection && speciesSection.animalTable
          ? {
            headers: speciesSection.animalTable.headers,
            rows: speciesSection.animalTable.rows,
            changeHref: readOnly ? null : '/animal-identification-details'
          }
          : null))

    grouped.get(cardKey).speciesBlocks.push({
      speciesLabel,
      rows: rows.map((row, index) => ({
        ...row,
        showChange: !readOnly && index === 0
      })),
      identification,
      identificationError
    })
  })

  return Array.from(grouped.values())
}

function buildGoodsWeightAndTemperatureCard (sessionData, readOnly) {
  const rows = []

  if (showsGerminalGrossWeightField(sessionData)) {
    const grossWeight = getGrossWeightValue(sessionData)

    rows.push({
      key: 'Total gross weight',
      value: grossWeight ? `${grossWeight} kg` : formatReviewValueOrNa(grossWeight),
      changeHref: readOnly ? null : '/consignment-gross-weight',
      showChange: !readOnly
    })
  }

  if (showsGerminalTemperatureQuestion(sessionData)) {
    rows.push({
      key: 'Temperature',
      value: formatReviewValueOrNa(sessionData.storageTemperature),
      changeHref: readOnly ? null : '/consignment-details',
      showChange: !readOnly
    })
  }

  if (!rows.length) {
    return null
  }

  return {
    id: 'review-weight-and-temperature',
    title: 'Commodity details',
    changeHref: null,
    headerAction: null,
    rows,
    hasError: false,
    errorMessage: null
  }
}

function buildDesignRelease2DocumentCards (uploadedDocumentsCard, readOnly) {
  const documents = uploadedDocumentsCard.documents || []
  const headerAction = readOnly
    ? null
    : {
      type: 'change',
      href: uploadedDocumentsCard.changeHref || '/upload-documents'
    }

  if (!documents.length) {
    return [{
      id: uploadedDocumentsCard.id,
      title: 'Document 1',
      headerAction,
      changeHref: headerAction ? headerAction.href : null,
      rows: [{
        key: 'Document reference',
        value: 'Not applicable'
      }],
      hasError: uploadedDocumentsCard.hasError,
      errorMessage: uploadedDocumentsCard.errorMessage
    }]
  }

  return documents.map((document, index) => ({
    id: `${uploadedDocumentsCard.id}-${index + 1}`,
    title: document.title || `Document ${index + 1}`,
    headerAction,
    changeHref: headerAction ? headerAction.href : null,
    rows: document.rows,
    hasError: false,
    errorMessage: null
  }))
}

function withDr2HeaderChange (card, readOnly) {
  if (!card) {
    return card
  }

  return {
    ...card,
    headerAction: !readOnly && card.changeHref
      ? {
        type: 'change',
        href: card.changeHref
      }
      : card.headerAction || null
  }
}

function buildDesignRelease2ReviewPresentation (viewModel, sessionData, readOnly, reviewVariant = 'journey') {
  const hideDocuments = isDesignRelease21TemplateCreate(sessionData)
  const importReasonCard = withDr2HeaderChange({
    ...viewModel.aboutConsignment.importReasonCard,
    title: 'Main import reason'
  }, readOnly)
  const additionalAnimalDetailsCard = viewModel.descriptionOfGoods.additionalAnimalDetailsCard
    ? withDr2HeaderChange({
      ...viewModel.descriptionOfGoods.additionalAnimalDetailsCard,
      title: 'Additional details'
    }, readOnly)
    : null
  // A template in the updated versions can leave addresses and the CPH number out, so a
  // blank one reads "Not added" there.
  const showBlankAddressesAsNotAdded = hasJourneyUpdates(sessionData) && isCreatingTemplateJourney(sessionData)
  const rolesCard = withDr2HeaderChange({
    ...viewModel.addresses.rolesCard,
    ...(showBlankAddressesAsNotAdded
      ? {
          rows: (viewModel.addresses.rolesCard.rows || []).map((row) => ({
            ...row,
            value: row.value === 'Not applicable' ? TEMPLATE_BLANK_ADDRESS_TEXT : row.value
          }))
        }
      : {}),
    title: 'Consignment addresses'
  }, readOnly)
  const contactAddressCard = withDr2HeaderChange({
    ...viewModel.contactAddress.contactAddressCard,
    title: 'Contact address'
  }, readOnly)
  const transportDetailsCard = withDr2HeaderChange({
    ...viewModel.movement.transportDetailsCard
  }, readOnly)

  const arrivalDetailsCard = withDr2HeaderChange({
    ...viewModel.movement.arrivalDetailsCard,
    subsections: viewModel.movement.transitCountriesCard
      ? [{
        heading: 'Transit countries',
        changeHref: viewModel.movement.transitCountriesCard.changeHref,
        rows: viewModel.movement.transitCountriesCard.rows.map((row) => ({
          ...row,
          showChange: !readOnly
        }))
      }]
      : null
  }, readOnly)

  return {
    aboutConsignment: {
      importDetailsCard: withDr2HeaderChange(viewModel.aboutConsignment.importDetailsCard, readOnly),
      animalDetailsCard: withDr2HeaderChange(viewModel.aboutConsignment.animalDetailsCard, readOnly),
      importReasonCard
    },
    descriptionOfGoods: {
      commodityCards: buildDesignRelease2CommodityCards(
        sessionData,
        viewModel.descriptionOfGoods.speciesSections,
        readOnly,
        reviewVariant
      ),
      goodsWeightAndTemperatureCard: buildGoodsWeightAndTemperatureCard(sessionData, readOnly),
      additionalAnimalDetailsCard
    },
    movement: {
      arrivalDetailsCard,
      transportDetailsCard
    },
    addresses: {
      rolesCard
    },
    contactAddress: {
      contactAddressCard
    },
    documents: hideDocuments
      ? null
      : {
          documentCards: reviewVariant === 'action-required' && !hasUploadedDocuments(sessionData)
            ? []
            : buildDesignRelease2DocumentCards(viewModel.documents.uploadedDocumentsCard, readOnly),
          sectionError: reviewVariant === 'action-required' && !hasUploadedDocuments(sessionData)
            ? 'Upload a valid health certificate'
            : null
        }
  }
}

function mapStatusTextToReviewVariant (statusText = '') {
  const normalised = String(statusText).trim().toLowerCase()

  if (normalised === 'submitted') {
    return 'submitted'
  }

  if (normalised === 'submission complete' || normalised === 'complete' || normalised === 'completed') {
    return 'submission-complete'
  }

  if (normalised === 'submitted action required' || normalised === 'action required') {
    return 'action-required'
  }

  if (normalised === 'draft' || normalised === 'new' || normalised === 'in progress' || normalised === 'in-progress') {
    return 'draft'
  }

  return 'draft'
}

// The updated versions work out the dates of their example dashboard notifications from
// today's date, so each tab keeps to its own rule however long the prototype
// has been running:
//
//   Past       arrived at least 2 weeks ago (the notification moves to the
//              Past tab 2 weeks after its arrival date)
//   Submitted  submitted in the last few days; arrives between 10 days ago
//              and a few weeks from now, so never old enough for Past
//   Draft      not submitted; arrives in the future
//   Amend      already submitted and now being changed; arrives in the future
//
// Each list is days from today for the arrival date, used in turn.
const TESTING3_DASHBOARD_ARRIVAL_DAY_OFFSETS = {
  'submission-complete': [-15, -18, -22, -27, -33, -40, -48, -57, -67, -78],
  submitted: [3, 9, -4, 16, -10, 24],
  'action-required': [5, 12, -2, 19],
  draft: [14, 21, 30, 42],
  amend: [8, 17, 26]
}

function addDaysToDate (date, days) {
  const next = startOfDay(date)

  next.setDate(next.getDate() + days)

  return next
}

function formatDocumentIssueDate (date) {
  return `${String(date.getDate()).padStart(2, '0')}/${String(date.getMonth() + 1).padStart(2, '0')}/${date.getFullYear()}`
}

// The example dashboard notifications. Their position decides their reference,
// so the shared ones keep their order and the Amend examples go after them.
function getStaticDashboardNotifications (sessionData, referenceDate = new Date()) {
  if (!hasJourneyUpdates(sessionData)) {
    return dashboardData.notifications
  }

  const today = startOfDay(referenceDate)
  const countByVariant = {}

  return [...dashboardData.notifications, ...testing3DashboardAmendNotifications].map((notification) => {
    const variant = notification.isAmend
      ? 'amend'
      : notification.reviewVariant || mapStatusTextToReviewVariant(notification.statusText)
    const offsets = TESTING3_DASHBOARD_ARRIVAL_DAY_OFFSETS[variant]

    if (!offsets) {
      return notification
    }

    const position = countByVariant[variant] || 0
    countByVariant[variant] = position + 1

    // Past the end of the list, keep moving a week at a time in the same direction
    const overflow = Math.max(0, position - (offsets.length - 1))
    const direction = variant === 'submission-complete' ? -1 : 1
    const arrivalOffset = offsets[Math.min(position, offsets.length - 1)] + (overflow * 7 * direction)
    const arrival = addDaysToDate(today, arrivalOffset)

    if (variant === 'draft') {
      // Started a few days ago
      return {
        ...notification,
        arrivalDate: formatDeclarationDate(arrival),
        dateCreated: formatDeclarationDate(addDaysToDate(today, -3 - position)),
        documentDateOfIssue: formatDocumentIssueDate(addDaysToDate(today, -5 - position))
      }
    }

    // Submitted before it arrived, and never later than yesterday
    const submittedOffset = Math.min(arrivalOffset - 4, -1 - (position % 5))
    const submitted = addDaysToDate(today, submittedOffset)

    return {
      ...notification,
      arrivalDate: formatDeclarationDate(arrival),
      dateSubmitted: formatDeclarationDate(submitted),
      documentDateOfIssue: formatDocumentIssueDate(addDaysToDate(submitted, -2))
    }
  })
}

function getDashboardNotificationMetadata (sessionData, reference) {
  const normalisedReference = String(reference || '').trim()

  if (!normalisedReference) {
    return null
  }

  const submittedMatch = (sessionData.submittedNotifications || []).find((notification) =>
    notification.reference === normalisedReference
  )

  if (submittedMatch) {
    const conditionalItems = getConditionalSubmissionItems(submittedMatch.snapshot, sessionData)

    return {
      reference: submittedMatch.reference,
      statusText: conditionalItems.length ? 'Submitted action required' : 'Submitted',
      reviewVariant: conditionalItems.length ? 'action-required' : 'submitted',
      dateSubmitted: formatDateForDashboard(submittedMatch.submittedAt),
      conditionalItems
    }
  }

  const draftMatch = (sessionData.draftNotifications || []).find((notification) =>
    notification.reference === normalisedReference
  )

  if (draftMatch) {
    return {
      reference: draftMatch.reference,
      statusText: draftMatch.statusText || 'Draft',
      reviewVariant: 'draft',
      dateCreated: formatDateForDashboard(draftMatch.createdAt),
      snapshot: draftMatch.snapshot
    }
  }

  const staticNotification = getStaticDashboardNotifications(sessionData)
    .map((notification, index) => ({
      ...notification,
      reference: isTestingSessionData(sessionData)
        ? notification.reference
        : toDesignReleaseDashboardReference(notification.reference, index, sessionData)
    }))
    .find((notification) => notification.reference === normalisedReference)

  if (!staticNotification) {
    return null
  }

  return {
    ...staticNotification,
    reviewVariant: staticNotification.reviewVariant || mapStatusTextToReviewVariant(staticNotification.statusText),
    conditionalItems: staticNotification.reviewVariant === 'action-required'
      ? getConditionalSubmissionItems(buildDashboardNotificationSnapshot(staticNotification), sessionData)
      : []
  }
}

function buildDr2ActionRequiredWarningText (conditionalItems = []) {
  if (!conditionalItems.length) {
    return 'You need to complete missing information before import'
  }

  const needsIdentifiers = conditionalItems.some((item) => item.includes('identifier'))
  const needsDocuments = conditionalItems.some((item) => item.includes('document') || item.includes('certificate'))

  if (needsIdentifiers && needsDocuments) {
    return 'You need to complete animal identifiers and upload a health certificate'
  }

  if (needsIdentifiers) {
    return 'You need to complete animal identifiers'
  }

  if (needsDocuments) {
    return 'You need to upload a health certificate'
  }

  return conditionalItems[0]
}

function buildDr2ReviewPageHeader (metadata = {}, reviewVariant = 'journey', sessionData = null) {
  const statusConfig = {
    draft: {
      text: 'Draft',
      modifier: 'draft'
    },
    submitted: {
      text: 'Submitted',
      modifier: 'submitted'
    },
    'submission-complete': {
      text: 'Submission complete',
      modifier: 'submission-complete'
    },
    'action-required': {
      text: 'Submitted action required',
      modifier: 'action-required'
    }
  }
  const status = statusConfig[reviewVariant] || statusConfig.draft
  // Design release 2, Round 1 (Germinals) and Round 2 (Live animals) show the
  // same status label and colour here as on the notification's dashboard card:
  // "Draft" in grey, "Submitted" in blue, and "Past" in green once the
  // notification is in the Past tab. What still needs doing on a submitted
  // notification is said by the warning below the label, not the label.
  const dashboardStatus = hasJourneyUpdates(sessionData)
    ? ({
        draft: { text: 'Draft', tagModifier: 'template' },
        submitted: { text: 'Submitted', tagModifier: 'submitted' },
        'action-required': { text: 'Submitted', tagModifier: 'submitted' },
        'submission-complete': { text: 'Past', tagModifier: 'submission-complete' }
      })[reviewVariant]
    : null

  return {
    reference: metadata.reference,
    statusText: dashboardStatus ? dashboardStatus.text : (metadata.statusText || status.text),
    statusModifier: status.modifier,
    // Colour of the status label. The "template" modifier is the grey one.
    statusTagModifier: dashboardStatus ? dashboardStatus.tagModifier : status.modifier,
    dateLabel: reviewVariant === 'draft' ? 'Date created' : 'Date submitted',
    dateValue: reviewVariant === 'draft'
      ? (metadata.dateCreated || formatDeclarationDate())
      : (metadata.dateSubmitted || formatDeclarationDate()),
    warningText: reviewVariant === 'action-required'
      ? buildDr2ActionRequiredWarningText(metadata.conditionalItems)
      : null,
    showAmendButton: reviewVariant === 'action-required' || reviewVariant === 'submitted',
    showCopyButton: true,
    copyHref: metadata.copyHref || '/notifications/copy-as-new',
    amendHref: metadata.amendHref || '/notifications/amend',
    makeTemplateHref: metadata.makeTemplateHref || '/notifications/make-template',
    deleteHref: metadata.deleteHref || '/notifications/delete',
    showDeleteButton: true
  }
}

function getCopyAsNewSourceSnapshot (sessionData, options = {}) {
  const submittedId = String(options.submittedId || '').trim()
  const reference = String(options.reference || '').trim()

  if (submittedId) {
    const submittedNotification = getSubmittedNotificationById(sessionData, submittedId)

    if (!submittedNotification) {
      return null
    }

    return submittedNotification.snapshot
  }

  if (reference) {
    const metadata = getDashboardNotificationMetadata(sessionData, reference)

    if (!metadata) {
      return null
    }

    return metadata.snapshot || buildDashboardNotificationSnapshot(metadata)
  }

  return sessionData
}

function cloneCarriedOverValue (value) {
  if (value == null || typeof value !== 'object') {
    return value
  }

  return JSON.parse(JSON.stringify(value))
}

function applyCarriedOverNotificationFields (sessionData, source = {}) {
  const carriedOverKeys = [
    // 1. About the consignment — import details
    'countryOfOrigin',
    'regionOfOriginRequired',
    'regionOfOriginCode',
    'regionOfOriginCodeSuffix',
    'internalReference',
    // What are you importing
    'selectedSpecies',
    'commoditySelections',
    'commodityId',
    'commodityCode',
    'commodityName',
    'notificationType',
    // Main reason for import
    'importReason',
    'internalMarketPurpose',
    'transhipmentDestinationCountry',
    'transitExitBorderControlPost',
    'transitDestinationCountry',
    'temporaryAdmissionExitDate',
    'temporaryAdmissionPortOfExit',
    // 2. Additional animal details
    'certificationPurpose',
    'unweanedAnimals',
    'storageTemperature',
    // 3. Roles and addresses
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
    'permanentAddressAnimals'
  ]

  carriedOverKeys.forEach((key) => {
    if (source[key] !== undefined) {
      sessionData[key] = cloneCarriedOverValue(source[key])
    }
  })

  if (sessionData.certificationPurpose) {
    sessionData.certificationPurpose = mapTemplateCertificationPurpose(sessionData.certificationPurpose)
  }
}

function canMakeTemplateFromNotification (sessionData) {
  return isDesignRelease21OnlySessionData(sessionData) || isRound2TestingSessionData(sessionData)
}

function loadNotificationIntoTemplateSession (sessionData, sourceSnapshot, backLink) {
  if (!sourceSnapshot || typeof sourceSnapshot !== 'object') {
    return false
  }

  const source = cloneSubmittedNotificationSnapshot(sourceSnapshot)
  const skipKeys = new Set([
    '_designRelease21',
    '_isDesignRelease21Version',
    '_isTesting2Version',
    '_isTesting3Version',
    '_isTesting4Version',
    '_isEntryVersion',
    '_isCrossJourneyVersion',
    '_isDesignRelease1BuiltVersion',
    '_testing',
    '_testing2',
    '_testing3',
    '_testing4',
    '_entry',
    '_crossJourney',
    '_designRelease1Built',
    'addressBookAddedAddresses',
    'amendingFrom',
    'amendOriginalSnapshot',
    'dashboardSuccessMessage',
    'deletedNotificationReferences',
    'deletedTemplateIds',
    'draftNotifications',
    'editingTemplateId',
    'errorList',
    'errors',
    'isCreatingTemplate',
    'isEditingTemplateFromReview',
    'makeTemplateBackLink',
    'makingTemplateFromNotification',
    'notificationStatus',
    'savedTemplates',
    'submittedNotifications',
    'templateId',
    'templateName',
    'templatesSuccessMessage'
  ])

  resetNotificationJourneySession(sessionData)

  Object.keys(source).forEach((key) => {
    if (skipKeys.has(key)) {
      return
    }

    sessionData[key] = cloneCarriedOverValue(source[key])
  })

  sessionData.isCreatingTemplate = true
  sessionData.makingTemplateFromNotification = true
  sessionData.makeTemplateBackLink = backLink
  sessionData.notificationStatus = 'Draft'

  return true
}

function copyNotificationAsNewIntoSession (sessionData, sourceSnapshot) {
  if (!sourceSnapshot || typeof sourceSnapshot !== 'object') {
    return false
  }

  const source = cloneSubmittedNotificationSnapshot(sourceSnapshot)

  resetNotificationJourneySession(sessionData)
  applyCarriedOverNotificationFields(sessionData, source)
  if (!sessionData.notificationType) {
    sessionData.notificationType = getNotificationType(sessionData)
  }
  sessionData.notificationReference = generateDesignReleaseNotificationReference(sessionData)
  sessionData.notificationStatus = 'Draft'
  sessionData.errorList = null
  sessionData.errors = null
  persistDraftNotification(sessionData)

  return true
}

function loadDraftSnapshotIntoSession (sessionData, snapshot) {
  const preserveKeys = [
    '_isDesignRelease21Version',
    '_isTesting2Version',
    '_isTesting3Version',
    '_isTesting4Version',
    '_isEntryVersion',
    '_isCrossJourneyVersion',
    '_designRelease21',
    '_testing2',
    '_testing3',
    '_testing4',
    '_entry',
    '_crossJourney',
    'deletedNotificationReferences',
    'draftNotifications',
    'submittedNotifications',
    'addressBookAddedAddresses'
  ]
  const preserved = {}

  preserveKeys.forEach((key) => {
    if (sessionData[key] !== undefined) {
      preserved[key] = sessionData[key]
    }
  })

  Object.keys(sessionData).forEach((key) => {
    delete sessionData[key]
  })

  Object.assign(sessionData, snapshot, preserved)
}

function resolveDesignRelease2ReviewPageOptions (req, options = {}) {
  const submittedId = (options.submittedId || '').trim()
  const reference = (options.reference || '').trim()
  const dashboardBackLink = getDashboardBackLink(req.session.data)

  if (submittedId) {
    const submittedNotification = getSubmittedNotificationById(req.session.data, submittedId)

    if (!submittedNotification) {
      return { redirectTo: dashboardBackLink }
    }

    const conditionalItems = getConditionalSubmissionItems(submittedNotification.snapshot, req.session.data)
    const reviewVariant = conditionalItems.length ? 'action-required' : 'submitted'
    const metadata = {
      reference: submittedNotification.reference,
      statusText: conditionalItems.length ? 'Submitted action required' : 'Submitted',
      dateSubmitted: formatDateForDashboard(submittedNotification.submittedAt),
      conditionalItems,
      copyHref: `/notifications/copy-as-new?submitted=${encodeURIComponent(submittedId)}`,
      amendHref: `/notifications/amend?submitted=${encodeURIComponent(submittedId)}`,
      makeTemplateHref: `/notifications/make-template?submitted=${encodeURIComponent(submittedId)}`,
      deleteHref: `/notifications/delete?submitted=${encodeURIComponent(submittedId)}`
    }

    return {
      sessionData: submittedNotification.snapshot,
      readOnly: true,
      showActions: false,
      reviewVariant,
      backLink: dashboardBackLink,
      pageHeader: buildDr2ReviewPageHeader(metadata, reviewVariant, req.session.data)
    }
  }

  if (reference) {
    const metadata = getDashboardNotificationMetadata(req.session.data, reference)

    if (!metadata) {
      return { redirectTo: dashboardBackLink }
    }

    const snapshot = metadata.snapshot || buildDashboardNotificationSnapshot(metadata)
    const reviewVariant = metadata.reviewVariant || mapStatusTextToReviewVariant(metadata.statusText)
    const isDraft = reviewVariant === 'draft'
    const isActionRequired = reviewVariant === 'action-required'

    if (isDraft || isActionRequired) {
      loadDraftSnapshotIntoSession(req.session.data, snapshot)
    }

    return {
      sessionData: (isDraft || isActionRequired) ? req.session.data : snapshot,
      readOnly: !isDraft,
      showActions: isDraft,
      reviewVariant,
      backLink: dashboardBackLink,
      pageHeader: buildDr2ReviewPageHeader({
        ...metadata,
        reference,
        copyHref: `/notifications/copy-as-new?reference=${encodeURIComponent(reference)}`,
        amendHref: `/notifications/amend?reference=${encodeURIComponent(reference)}`,
        makeTemplateHref: `/notifications/make-template?reference=${encodeURIComponent(reference)}`,
        deleteHref: `/notifications/delete?reference=${encodeURIComponent(reference)}`
      }, reviewVariant, req.session.data)
    }
  }

  return {
    sessionData: options.sessionData || req.session.data,
    readOnly: false,
    showActions: true,
    reviewVariant: 'journey',
    backLink: options.backLink || '/notification-hub',
    pageHeader: null
  }
}

function renderReviewNotificationPage (req, res, options = {}) {
  const isDr2 = isDesignRelease2SessionData(req.session.data)
  let sessionData = options.sessionData || req.session.data
  let readOnly = Boolean(options.readOnly)
  let showActions = options.showActions
  let reviewVariant = options.reviewVariant || 'journey'
  let backLink = options.backLink || '/notification-hub'
  let pageHeader = options.pageHeader || null

  if (isDr2 && !options.reviewVariant && (options.submittedId || options.reference)) {
    const resolved = resolveDesignRelease2ReviewPageOptions(req, {
      submittedId: options.submittedId,
      reference: options.reference,
      sessionData: options.sessionData,
      backLink: options.backLink
    })

    if (resolved.redirectTo) {
      return res.redirect(resolved.redirectTo)
    }

    sessionData = resolved.sessionData
    readOnly = resolved.readOnly
    showActions = resolved.showActions
    reviewVariant = resolved.reviewVariant
    backLink = resolved.backLink
    pageHeader = resolved.pageHeader
  }

  if (showActions === undefined) {
    showActions = !readOnly
  }

  // Dashboard snapshots are shared between versions, so carry the version over
  if (isTesting4SessionData(req.session.data)) {
    sessionData = { ...sessionData, _isTesting4Version: true }
  }

  if (req.session.data._isEntryVersion) {
    sessionData = { ...sessionData, _isEntryVersion: true }
  }

  if (req.session.data._isCrossJourneyVersion) {
    sessionData = { ...sessionData, _isCrossJourneyVersion: true }
  }

  if (isTesting3SessionData(req.session.data)) {
    sessionData = { ...sessionData, _isTesting3Version: true }
  }

  if (isTesting2SessionData(req.session.data)) {
    sessionData = { ...sessionData, _isTesting2Version: true }
  }

  if (
    reviewVariant === 'journey' &&
    sessionData &&
    sessionData.makingTemplateFromNotification &&
    !options.backLink
  ) {
    backLink = '/templates/create'
  }

  const isAmending = String(sessionData.notificationStatus || '').trim() === 'Amend'
  const isTemplateCreate = isDesignRelease21TemplateCreate(sessionData)
  const showAmendResubmitHeading = isAmending && hasAmendChanges(sessionData)
  const viewModel = readOnly
    ? applyReadOnlyReviewViewModel(getReviewNotificationViewModel(sessionData))
    : isAmending || isTemplateCreate
      ? clearReviewViewModelErrors(getReviewNotificationViewModel(sessionData))
      : getReviewNotificationViewModelWithErrors(sessionData)

  const renderOptions = {
    backLink,
    readOnly,
    reviewVariant,
    pageHeader,
    pageName: reviewVariant === 'journey'
      ? (isTemplateCreate
        ? 'Review your template'
        : (showAmendResubmitHeading ? 'Review before re-submitting' : 'Review your notification'))
      : null,
    showActions,
    cancelAmendHref: isAmending
      ? '/notifications/cancel-amend'
      : null,
    deleteHref: reviewVariant === 'journey'
      ? (isTemplateCreate
        ? ((sessionData.editingTemplateId || sessionData.templateId)
          ? `/templates/${sessionData.editingTemplateId || sessionData.templateId}/delete`
          : '/templates/discard')
        : `/notifications/delete?reference=${encodeURIComponent(sessionData.notificationReference || PROTOTYPE_NOTIFICATION_REFERENCE)}`)
      : null,
    ...viewModel,
    data: {
      ...sessionData,
      errorList: readOnly || reviewVariant === 'action-required' || isAmending || isTemplateCreate
        ? null
        : (viewModel.errorList.length ? viewModel.errorList : null)
    }
  }

  if (isDr2) {
    renderOptions.dr2Review = buildDesignRelease2ReviewPresentation(
      viewModel,
      sessionData,
      readOnly,
      reviewVariant
    )
  }

  return res.render('review-notification', renderOptions)
}

function formatDeleteSummaryValue (value) {
  return formatReviewValueOrNa(value)
}

function formatDeleteCommodityLabel (sessionData) {
  const grouped = []
  const indexByCommonName = new Map()

  normalizeSelectedSpecies(sessionData && sessionData.selectedSpecies).forEach((speciesId) => {
    const match = getSpeciesMatch(speciesId)

    if (!match) {
      return
    }

    const commonName = isOtherLiveMammalsCommodityCode(match.commodity)
      ? getSpeciesCommonName(match)
      : match.commodity.name
    const latinName = toTitleCaseLabel(match.species.label || match.species.commonName || '')
    const groupName = commonName || latinName

    if (!groupName) {
      return
    }

    const groupKey = groupName.toLowerCase()

    if (!indexByCommonName.has(groupKey)) {
      indexByCommonName.set(groupKey, grouped.length)
      grouped.push({
        commonName: groupName,
        latinNames: []
      })
    }

    if (latinName && latinName.toLowerCase() !== groupName.toLowerCase()) {
      const group = grouped[indexByCommonName.get(groupKey)]

      if (!group.latinNames.includes(latinName)) {
        group.latinNames.push(latinName)
      }
    }
  })

  if (!grouped.length) {
    return ''
  }

  return grouped.map((group) => {
    if (!group.latinNames.length) {
      return group.commonName
    }

    return `${group.commonName} (${group.latinNames.join(', ')})`
  }).join(', ')
}

function getDeleteQuantityValue (sessionData) {
  const source = sessionData || {}

  if (hasGerminalProductsOnly(source)) {
    const packages = getTotalPackageCount(source)

    if (packages > 0) {
      return String(packages)
    }
  }

  const animals = getTotalAnimalCount(source)

  if (animals > 0) {
    return String(animals)
  }

  if (typeof source.numberOfAnimals === 'string') {
    return source.numberOfAnimals.trim()
  }

  return ''
}

function getDeleteOriginValue (sessionData) {
  return String(sessionData?.countryOfOrigin || '').trim()
}

function buildDeleteSummaryRow (key, value, options = {}) {
  if (options.html) {
    return {
      key: { text: key },
      value: { html: value }
    }
  }

  return {
    key: { text: key },
    value: { text: formatDeleteSummaryValue(value) }
  }
}

function buildDeleteNotificationSummaryRows (sessionData, options = {}) {
  const metadata = options.metadata || {}

  return [
    buildDeleteSummaryRow('Reference number', options.reference || metadata.reference),
    buildDeleteSummaryRow(
      'Commodity',
      formatDeleteCommodityLabel(sessionData) || metadata.commodityLabel
    ),
    buildDeleteSummaryRow(
      'Number',
      getDeleteQuantityValue(sessionData) || metadata.numberOfAnimals || metadata.quantityValue
    ),
    buildDeleteSummaryRow(
      'Origin',
      getDeleteOriginValue(sessionData) || metadata.origin
    )
  ]
}

function buildDeleteTemplateSummaryRows (templateName) {
  return [
    buildDeleteSummaryRow('Name', templateName)
  ]
}

function escapeHtml (value) {
  return String(value == null ? '' : value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
}

function formatDeleteAddressHtml (entry) {
  const lines = []
  const name = String(entry.name || '').trim()

  if (name) {
    lines.push(name)
  }

  const addressLines = Array.isArray(entry.addressLines) && entry.addressLines.length
    ? entry.addressLines
    : String(entry.address || '').split('\n')

  addressLines.forEach((line) => {
    const text = String(line || '').trim()

    if (text && !lines.some((existing) => existing.toLowerCase() === text.toLowerCase())) {
      lines.push(text)
    }
  })

  const country = String(entry.country || '').trim()

  if (country && !lines.some((existing) => existing.toLowerCase() === country.toLowerCase())) {
    lines.push(country)
  }

  if (!lines.length) {
    const details = resolveAddressBookDetails(entry)
    ;[
      details.nameOrOrganisation,
      details.addressLine1,
      details.addressLine2,
      details.townOrCity,
      details.county,
      details.postcode,
      details.country
    ].forEach((line) => {
      const text = String(line || '').trim()

      if (text) {
        lines.push(text)
      }
    })
  }

  if (!lines.length) {
    return escapeHtml('Not applicable')
  }

  return lines.map(escapeHtml).join('<br>')
}

function buildDeleteAddressSummaryRows (entry) {
  return [
    buildDeleteSummaryRow('Address', formatDeleteAddressHtml(entry), { html: true })
  ]
}

function buildDeleteNotificationViewLocals (options = {}) {
  const reference = options.reference

  return {
    pageName: 'Delete this notification?',
    confirmText: 'Confirm that you want to delete this notification.',
    summaryRows: buildDeleteNotificationSummaryRows(options.sessionData, {
      reference,
      metadata: options.metadata || {}
    }),
    backLink: options.backLink,
    notificationReference: reference,
    deleteAction: options.deleteAction
  }
}

function renderDeleteNotificationPage (req, res) {
  const submittedId = (req.query.submitted || '').trim()
  const reference = (req.query.reference || '').trim()
  const dashboardBackLink = getDashboardBackLink(req.session.data)

  if (!isDesignRelease2SessionData(req.session.data) || (!submittedId && !reference)) {
    return res.redirect(dashboardBackLink)
  }

  const reviewOptions = resolveDesignRelease2ReviewPageOptions(req, { submittedId, reference })

  if (reviewOptions.redirectTo) {
    const sessionReference = String(req.session.data.notificationReference || '').trim()

    if (reference && sessionReference === reference) {
      return res.render('delete-notification', buildDeleteNotificationViewLocals({
        sessionData: req.session.data,
        backLink: '/review-notification',
        reference,
        deleteAction: buildDashboardNotificationDeleteHref({ reference })
      }))
    }

    return res.redirect(reviewOptions.redirectTo)
  }

  const notificationReference = reviewOptions.pageHeader && reviewOptions.pageHeader.reference
    ? reviewOptions.pageHeader.reference
    : PROTOTYPE_NOTIFICATION_REFERENCE

  return res.render('delete-notification', buildDeleteNotificationViewLocals({
    sessionData: reviewOptions.sessionData || req.session.data,
    backLink: buildDashboardNotificationViewHref(req.session.data, submittedId ? { submittedId } : { reference }),
    reference: notificationReference,
    metadata: getDashboardNotificationMetadata(req.session.data, notificationReference) || {},
    deleteAction: buildDashboardNotificationDeleteHref(submittedId ? { submittedId } : { reference })
  }))
}

function buildAmendNotificationViewLocals (options = {}) {
  const reference = options.reference

  return {
    pageName: 'Amend this notification?',
    confirmText: 'Confirm that you want to amend this notification.',
    summaryRows: buildDeleteNotificationSummaryRows(options.sessionData, {
      reference,
      metadata: options.metadata || {}
    }),
    backLink: options.backLink,
    notificationReference: reference,
    amendAction: options.amendAction
  }
}

function renderAmendNotificationPage (req, res) {
  const submittedId = (req.query.submitted || '').trim()
  const reference = (req.query.reference || '').trim()
  const dashboardBackLink = getDashboardBackLink(req.session.data)

  if (!isDesignRelease21SessionData(req.session.data) || (!submittedId && !reference)) {
    return res.redirect(dashboardBackLink)
  }

  const sourceSnapshot = getCopyAsNewSourceSnapshot(req.session.data, {
    submittedId,
    reference
  })

  if (!sourceSnapshot) {
    return res.redirect(dashboardBackLink)
  }

  const snapshot = cloneSubmittedNotificationSnapshot(sourceSnapshot)
  const notificationReference = snapshot.notificationReference || reference

  return res.render('amend-notification', buildAmendNotificationViewLocals({
    sessionData: snapshot,
    backLink: buildDashboardNotificationViewHref(
      req.session.data,
      submittedId ? { submittedId } : { reference: notificationReference }
    ),
    reference: notificationReference,
    metadata: getDashboardNotificationMetadata(req.session.data, notificationReference) || {},
    amendAction: buildDashboardNotificationAmendHref(
      submittedId ? { submittedId } : { reference: notificationReference }
    )
  }))
}

function startAmendNotification (req, res) {
  if (!isDesignRelease2SessionData(req.session.data)) {
    return res.redirect('/')
  }

  const submittedId = (req.query.submitted || '').trim()
  const reference = (req.query.reference || '').trim()
  const sourceSnapshot = getCopyAsNewSourceSnapshot(req.session.data, {
    submittedId,
    reference
  })

  if (!sourceSnapshot) {
    return res.redirect(getDashboardBackLink(req.session.data))
  }

  const snapshot = cloneSubmittedNotificationSnapshot(sourceSnapshot)
  const notificationReference = snapshot.notificationReference || reference ||
    generateDesignReleaseNotificationReference(req.session.data)

  loadDraftSnapshotIntoSession(req.session.data, snapshot)
  req.session.data.notificationReference = notificationReference
  req.session.data.notificationStatus = 'Amend'
  req.session.data.amendingFrom = {
    submittedId: submittedId || null,
    reference: reference || notificationReference || null
  }
  req.session.data.amendOriginalSnapshot = getComparableNotificationSnapshot(snapshot)
  req.session.data.errorList = null
  req.session.data.errors = null

  return res.redirect('/review-notification')
}

function formatDeclarationDate (date = new Date()) {
  const months = [
    'January', 'February', 'March', 'April', 'May', 'June',
    'July', 'August', 'September', 'October', 'November', 'December'
  ]

  return `${date.getDate()} ${months[date.getMonth()]} ${date.getFullYear()}`
}

function isCheckboxChecked (value) {
  if (Array.isArray(value)) {
    return value.includes('yes')
  }

  return value === 'yes'
}

function validateDeclaration (body) {
  const confirmed = isCheckboxChecked(body.declarationConfirmed)

  if (!confirmed) {
    return {
      errorList: [{
        text: 'Confirm that you have reviewed and comply with this declaration',
        href: '#declaration-confirmed'
      }],
      errors: {
        declarationConfirmed: {
          text: 'Confirm that you have reviewed and comply with this declaration'
        }
      }
    }
  }

  return { errorList: [], errors: {} }
}

function hasDeclarationConfirmed (sessionData) {
  return Boolean(sessionData.declarationConfirmedAt)
}

function hasAttachedItahc (sessionData) {
  return ensureUploadedDocuments(sessionData).some((document) => {
    const documentType = String(document.documentType || '').trim()

    return documentType === 'itahc' || documentType === 'health-certificate'
  })
}

function getMissingCertificateMessage (versionData) {
  return usesHealthCertificateWording(versionData)
    ? 'Health certificate is missing'
    : 'ITAHC is missing'
}

function getSubmittedNotificationDashboardErrorMessage (sessionData, versionData = sessionData) {
  if (!sessionData) {
    return null
  }

  if (!hasAttachedItahc(sessionData)) {
    return getMissingCertificateMessage(versionData)
  }

  if (
    hasAnimalIdentifiersRequired(sessionData) &&
    !hasAnimalIdentifiersComplete(sessionData)
  ) {
    return 'Information is missing'
  }

  return null
}

function getDashboardActionRequiredErrorMessage (notification = {}, versionData = {}) {
  if (notification.errorMessage) {
    return notification.errorMessage
  }

  const snapshot = notification.snapshot || buildDashboardNotificationSnapshot(notification)

  return getSubmittedNotificationDashboardErrorMessage(snapshot, versionData) || getMissingCertificateMessage(versionData)
}

function getConditionalSubmissionItems (sessionData, versionData = sessionData) {
  const items = []

  if (!hasAttachedItahc(sessionData)) {
    items.push(usesHealthCertificateWording(versionData)
      ? 'upload the health certificate and any other required documents'
      : 'upload the ITAHC and any other required documents')
  }

  // Soft follow-up only when identifiers are optional for submit (single commodity),
  // or when the multi-commodity minimum is met but not all identifiers are complete.
  if (
    hasAnimalIdentifiersRequired(sessionData) &&
    !hasAnimalIdentifiersComplete(sessionData) &&
    hasMinimumAnimalIdentifiersForSubmit(sessionData)
  ) {
    items.push('complete the animal identifier information in the notification')
  }

  return items
}

function renderDeclarationPage (req, res, locals = {}) {
  const sessionData = req.session.data

  return res.render('declaration', {
    backLink: '/review-notification',
    notificationReference: sessionData.notificationReference || PROTOTYPE_NOTIFICATION_REFERENCE,
    declarationDate: formatDeclarationDate(),
    declarationConfirmed: isCheckboxChecked(locals.declarationConfirmed) ||
      isCheckboxChecked(sessionData.declarationConfirmed),
    data: sessionData,
    ...locals
  })
}

function renderNotificationSubmittedPage (req, res) {
  const sessionData = req.session.data
  const beforeImportItems = Array.isArray(sessionData.conditionalSubmissionItems)
    ? sessionData.conditionalSubmissionItems
    : getConditionalSubmissionItems(sessionData)

  return res.render('notification-submitted', {
    notificationReference: sessionData.notificationReference || PROTOTYPE_NOTIFICATION_REFERENCE,
    beforeImportItems,
    isIncompleteSubmission: beforeImportItems.length > 0
  })
}

function getTotalPackageCount (sessionData) {
  const numberOfPackages = sessionData.numberOfPackages || {}

  return Object.values(numberOfPackages).reduce((total, value) => {
    const count = Number(value)

    return Number.isFinite(count) && count > 0 ? total + count : total
  }, 0)
}

function hasAllNotificationHubSectionsComplete (sessionData) {
  return hasNotificationComplete(sessionData)
}

function getNotificationHubViewModel (sessionData) {
  const statusComplete = { text: 'Complete', class: 'govuk-tag--green' }
  const statusTodo = { text: 'To do', class: 'govuk-tag--blue' }
  const totalAnimals = getTotalAnimalCount(sessionData)
  const showGerminalSummary = hasGerminalProductsOnly(sessionData)
  // Germinal products count the "Number of packages" answers, not the quantity
  const totalPackages = showGerminalSummary
    ? getTotalGerminalPackageCount(sessionData)
    : getTotalPackageCount(sessionData)
  const totalNetWeight = getTotalNetWeight(sessionData)
  const isCreatingTemplate = isCreatingTemplateJourney(sessionData)
  const skipShipmentFields = isDesignRelease21TemplateCreate(sessionData)

  return {
    notificationReference: sessionData.notificationReference || PROTOTYPE_NOTIFICATION_REFERENCE,
    isCreatingTemplate,
    templateName: sessionData.templateName || '',
    primaryAction: isCreatingTemplate
      ? (skipShipmentFields
          ? {
              text: 'Review template',
              href: '/review-notification'
            }
          : {
              text: 'Save template',
              href: '/templates/save'
            })
      : {
          text: 'Review and submit',
          href: '/review-notification'
        },
    secondaryAction: isCreatingTemplate
      ? {
          text: 'Return to manage templates',
          href: '/templates'
        }
      : {
          text: 'Return to dashboard',
          href: '/'
        },
    showGerminalSummary,
    animalCountDisplay: totalAnimals > 0 ? String(totalAnimals) : '0',
    packagesDisplay: totalPackages > 0 ? String(totalPackages) : '0',
    // Germinal products: the total of the "Quantity (unit/pieces)" answers
    quantityDisplay: getTotalPackageCount(sessionData) > 0 ? String(getTotalPackageCount(sessionData)) : '0',
    netWeightDisplay: formatNetWeightDisplay(totalNetWeight),
    tasklistHeading: isCreatingTemplate ? 'Template tasklist' : 'Notification tasklist',
    sections: [
      {
        title: '1. About the consignment',
        items: [
          {
            text: 'Where is this consignment coming from?',
            href: '/origin-of-the-import?from=hub',
            status: hasOriginDetails(sessionData) ? statusComplete : statusTodo
          },
          {
            text: 'What are you importing?',
            href: '/what-are-you-importing?from=hub',
            status: hasCommoditySelection(sessionData) ? statusComplete : statusTodo
          },
          {
            text: 'Main import reason',
            href: '/reason-for-import?from=hub',
            status: hasImportReasonComplete(sessionData) ? statusComplete : statusTodo
          }
        ]
      },
      {
        title: '2. Description of the goods',
        items: [
          {
            text: 'Commodity details',
            href: '/consignment-details?from=hub',
            status: hasConsignmentDetails(sessionData) ? statusComplete : statusTodo
          },
          ...(showsGerminalGrossWeightField(sessionData) ? [{
            text: 'Total gross weight',
            href: '/consignment-gross-weight?from=hub',
            status: hasGrossWeightComplete(sessionData) ? statusComplete : statusTodo
          }] : []),
          ...(hasAnimalIdentifiersRequired(sessionData) ? [{
            text: 'Identification details',
            href: '/animal-identification-details?from=hub',
            status: hasAnimalIdentifiersComplete(sessionData) ? statusComplete : statusTodo
          }] : []),
          ...(requiresAdditionalAnimalDetailsPage(sessionData) ? [{
            text: 'Additional details',
            href: '/additional-animal-details?from=hub',
            status: hasAdditionalAnimalDetailsComplete(sessionData) ? statusComplete : statusTodo
          }] : [])
        ]
      },
      {
        title: '3. Transport and arrival',
        items: [
          {
            text: 'Arrival details',
            href: '/arrival-details?from=hub',
            status: hasArrivalDetailsComplete(sessionData) ? statusComplete : statusTodo
          },
          ...(requiresTransitCountries(sessionData) ? [{
            text: 'Transit countries',
            href: '/transit-countries?from=hub',
            status: hasTransitCountriesSelected(sessionData) ? statusComplete : statusTodo
          }] : []),
          {
            text: 'Transport details',
            href: '/transporter?from=hub',
            status: hasTransportDetailsComplete(sessionData) ? statusComplete : statusTodo
          }
        ]
      },
      ...(skipShipmentFields
        ? []
        : [{
            title: '4. Documents',
            items: [
              {
                text: 'Upload documents',
                href: '/upload-documents?from=hub',
                status: hasUploadedDocuments(sessionData) ? statusComplete : statusTodo
              }
            ]
          }]),
      {
        // Named to match the page it opens: caption "Addresses", heading "Consignment addresses"
        title: skipShipmentFields ? '4. Addresses' : '5. Addresses',
        items: [
          {
            text: 'Consignment addresses',
            href: '/roles-and-addresses?from=hub',
            hint: 'Consignor or Exporter, Consignee, Importer and Place of Destination',
            status: hasConsignmentAddressesComplete(sessionData) ? statusComplete : statusTodo
          }
        ]
      },
      ...(omitsContactAddressQuestion(sessionData)
        ? []
        : [{
            title: skipShipmentFields ? '5. Contact address' : '6. Contact address',
            items: [
              {
                text: 'Contact address for this consignment',
                href: '/contact-address-for-consignment?from=hub',
                status: hasContactAddress(sessionData) ? statusComplete : statusTodo
              }
            ]
          }])
    ]
  }
}

function renderNotificationHubPage (req, res) {
  ensurePrototypeNotificationReference(req.session.data)
  persistDraftNotification(req.session.data)

  return res.render('notification-hub', {
    ...getNotificationHubViewModel(req.session.data)
  })
}

function buildDashboardPageHref (page, sort, tab, dashboardPath = '/', search = '', extraParams = {}) {
  const params = new URLSearchParams()

  Object.keys(extraParams || {}).forEach((key) => {
    if (extraParams[key]) {
      params.set(key, extraParams[key])
    }
  })

  if (tab && tab !== 'in-progress') {
    params.set('tab', tab)
  }

  if (search) {
    params.set('search', search)
  }

  if (sort) {
    params.set('sort', sort)
  }

  if (page > 1) {
    params.set('page', String(page))
  }

  const queryString = params.toString()

  return queryString ? `${dashboardPath}?${queryString}` : dashboardPath
}

function buildDashboardActionsPageHref (page, sort, delayFilter, category) {
  const params = new URLSearchParams()

  if (sort) {
    params.set('sort', sort)
  }

  if (delayFilter) {
    params.set('delayFilter', delayFilter)
  }

  if (category) {
    params.set('category', category)
  }

  if (page > 1) {
    params.set('page', String(page))
  }

  const queryString = params.toString()

  return queryString ? `/actions?${queryString}` : '/actions'
}

function buildDashboardActionsPagination (currentPage, totalPages, sort, delayFilter, category) {
  if (totalPages <= 1) {
    return {
      items: null,
      next: null,
      previous: null
    }
  }

  const items = []

  for (let page = 1; page <= totalPages; page++) {
    items.push({
      number: String(page),
      href: buildDashboardActionsPageHref(page, sort, delayFilter, category),
      current: page === currentPage
    })
  }

  return {
    items,
    next: currentPage < totalPages
      ? {
          href: buildDashboardActionsPageHref(currentPage + 1, sort, delayFilter, category),
          text: 'Next'
        }
      : null,
    previous: currentPage > 1
      ? {
          href: buildDashboardActionsPageHref(currentPage - 1, sort, delayFilter, category),
          text: 'Previous'
        }
      : null
  }
}

const DASHBOARD_CATEGORIES = {
  'live-animals': {
    heading: 'Live animals',
    path: '/live-animals'
  },
  'germinal-products': {
    heading: 'Germinal products',
    path: '/germinal-products'
  }
}

function getDashboardCategoryFromRequest (req) {
  const path = String(req.path || '').replace(/\/$/, '')

  if (path === '/live-animals' || path.endsWith('/live-animals')) {
    return 'live-animals'
  }

  if (path === '/germinal-products' || path.endsWith('/germinal-products')) {
    return 'germinal-products'
  }

  return String(req.query.category || '').trim()
}

function notificationMatchesDashboardCategory (notification, category) {
  if (!category) {
    return true
  }

  const label = String(notification.categoryLabel || '').trim().toLowerCase()

  if (category === 'live-animals') {
    return label === 'live animals'
  }

  if (category === 'germinal-products') {
    return label === 'germinal products'
  }

  return true
}

// Every word of the search must appear somewhere on the notification.
function notificationMatchesDashboardSearch (notification, search) {
  const statusDisplay = notification.statusDisplay || {}
  const searchableText = [
    notification.reference,
    notification.commodityLabel,
    notification.commodities,
    notification.categoryLabel,
    notification.consignee,
    notification.consignor,
    notification.origin,
    notification.statusText,
    statusDisplay.text
  ].flat().filter(Boolean).join(' ').toLowerCase()

  return search.toLowerCase().split(/\s+/).every((word) => searchableText.includes(word))
}

function getDashboardListPath (sessionData = {}, category = '') {
  if (DASHBOARD_CATEGORIES[category]) {
    return DASHBOARD_CATEGORIES[category].path
  }

  if (isDesignRelease21SessionData(sessionData)) {
    return '/live-animals'
  }

  return '/'
}

function getDashboardActionNotifications (sessionData = {}) {
  return getDashboardNotificationList(sessionData).filter((notification) => notification.needsAction)
}

function getDashboardStatusChangeNotifications (sessionData = {}) {
  return getDashboardNotificationList(sessionData).filter((notification) => notification.hasStatusChange)
}

function getDashboardInspectionNotifications (sessionData = {}) {
  return getDashboardNotificationList(sessionData).filter((notification) => notification.chosenForInspection)
}

function buildDashboardInspectionPageHref (page, sort) {
  const params = new URLSearchParams()

  if (sort) {
    params.set('sort', sort)
  }

  if (page > 1) {
    params.set('page', String(page))
  }

  const queryString = params.toString()

  return queryString ? `/inspection?${queryString}` : '/inspection'
}

function buildDashboardInspectionPagination (currentPage, totalPages, sort) {
  if (totalPages <= 1) {
    return {
      items: null,
      next: null,
      previous: null
    }
  }

  const items = []

  for (let page = 1; page <= totalPages; page++) {
    items.push({
      number: String(page),
      href: buildDashboardInspectionPageHref(page, sort),
      current: page === currentPage
    })
  }

  return {
    items,
    next: currentPage < totalPages
      ? {
          href: buildDashboardInspectionPageHref(currentPage + 1, sort),
          text: 'Next'
        }
      : null,
    previous: currentPage > 1
      ? {
          href: buildDashboardInspectionPageHref(currentPage - 1, sort),
          text: 'Previous'
        }
      : null
  }
}

const DASHBOARD_CHANGES_SECTIONS = [
  { id: 'passed-inspection', heading: 'Passed inspection' },
  { id: 'needs-inspection', heading: 'Needs inspection' },
  { id: 'delayed', heading: 'Delayed' }
]

function getDashboardChangesSections (sessionData = {}, category = '') {
  const statusChangeNotifications = getDashboardStatusChangeNotifications(sessionData)
    .filter((notification) => notificationMatchesDashboardCategory(notification, category))

  return DASHBOARD_CHANGES_SECTIONS
    .map((section) => ({
      ...section,
      notifications: statusChangeNotifications.filter((notification) => notification.statusChangeCategory === section.id)
    }))
    .filter((section) => section.notifications.length > 0)
}

function buildDashboardActionsDelayFilterItems (actionNotifications, selectedFilter) {
  const counts = {
    today: actionNotifications.filter((notification) => notification.delayCategory === 'today').length,
    'next-three-days': actionNotifications.filter((notification) => notification.delayCategory === 'next-three-days').length,
    'already-delayed': actionNotifications.filter((notification) => notification.delayCategory === 'already-delayed').length
  }

  const options = [
    { value: 'today', label: 'Today' },
    { value: 'next-three-days', label: 'Next 3 days' },
    { value: 'already-delayed', label: 'Already delayed' }
  ]

  return options.map((option) => ({
    value: option.value,
    checked: selectedFilter === option.value,
    html: `<span class="app-dr2-dashboard-filter-radios__option">${option.label}</span><span class="app-dr2-dashboard-filter-radios__count">(${counts[option.value]})</span>`
  }))
}

function buildDashboardPagination (currentPage, totalPages, sort, tab, dashboardPath = '/', search = '', extraParams = {}) {
  if (totalPages <= 1) {
    return {
      items: null,
      next: null,
      previous: null
    }
  }

  const items = []

  for (let page = 1; page <= totalPages; page++) {
    items.push({
      number: String(page),
      href: buildDashboardPageHref(page, sort, tab, dashboardPath, search, extraParams),
      current: page === currentPage
    })
  }

  return {
    items,
    next: currentPage < totalPages
      ? {
          href: buildDashboardPageHref(currentPage + 1, sort, tab, dashboardPath, search, extraParams),
          text: 'Next'
        }
      : null,
    previous: currentPage > 1
      ? {
          href: buildDashboardPageHref(currentPage - 1, sort, tab, dashboardPath, search, extraParams),
          text: 'Previous'
        }
      : null
  }
}

function formatDateForDashboard (value) {
  if (!value) {
    return 'Not applicable'
  }

  const isoDate = new Date(value)

  if (!Number.isNaN(isoDate.getTime()) && String(value).includes('T')) {
    return formatDeclarationDate(isoDate)
  }

  const date = parseArrivalDisplayDateToDate(value)

  if (!date) {
    return value
  }

  return formatDeclarationDate(date)
}

function cloneSubmittedNotificationSnapshot (sessionData) {
  const snapshot = JSON.parse(JSON.stringify(sessionData))

  delete snapshot.errorList
  delete snapshot.errors
  delete snapshot.contactAddressSuccessMessage
  delete snapshot.commoditySearch

  return snapshot
}

function getComparableNotificationSnapshot (sessionData) {
  const snapshot = cloneSubmittedNotificationSnapshot(sessionData)
  const transientKeys = [
    '_designRelease21',
    '_isDesignRelease21Version',
    '_isTesting2Version',
    '_isTesting3Version',
    '_isTesting4Version',
    '_isEntryVersion',
    '_isCrossJourneyVersion',
    '_isDesignRelease1BuiltVersion',
    '_testing',
    '_testing2',
    '_testing3',
    '_testing4',
    '_entry',
    '_crossJourney',
    '_designRelease1Built',
    'addressBookAddedAddresses',
    'amendingFrom',
    'amendOriginalSnapshot',
    'dashboardSuccessMessage',
    'deletedNotificationReferences',
    'draftNotifications',
    'notificationStatus',
    'savedTemplates',
    'submittedNotifications',
    'templatesSuccessMessage'
  ]

  transientKeys.forEach((key) => {
    delete snapshot[key]
  })

  return snapshot
}

function hasAmendChanges (sessionData) {
  if (!sessionData || !sessionData.amendOriginalSnapshot) {
    return false
  }

  return JSON.stringify(getComparableNotificationSnapshot(sessionData)) !==
    JSON.stringify(sessionData.amendOriginalSnapshot)
}

function persistDraftNotification (sessionData) {
  if (
    !isDesignRelease2SessionData(sessionData) ||
    isCreatingTemplateJourney(sessionData) ||
    isAmendingNotification(sessionData)
  ) {
    return null
  }

  ensurePrototypeNotificationReference(sessionData)

  return saveDraftNotification(sessionData)
}

function saveDraftNotification (sessionData, sourceSnapshot = sessionData) {
  if (!Array.isArray(sessionData.draftNotifications)) {
    sessionData.draftNotifications = []
  }

  const snapshot = cloneSubmittedNotificationSnapshot(sourceSnapshot)
  const reference = String(snapshot.notificationReference || '').trim()

  if (!reference) {
    return null
  }

  const existingDraft = sessionData.draftNotifications.find((notification) => notification.reference === reference)

  sessionData.draftNotifications = sessionData.draftNotifications.filter((notification) => notification.reference !== reference)
  sessionData.draftNotifications.unshift({
    reference,
    commodities: getReviewAnimalDetailsCommodityCodes(snapshot),
    commodityLabel: getReviewAnimalDetailsCommonNames(snapshot),
    categoryLabel: hasGerminalProductsOnly(snapshot) ? 'Germinal products' : 'Live animals',
    quantityLabel: hasGerminalProductsOnly(snapshot) ? GERMINAL_QUANTITY_LABEL : 'Number of animals',
    quantityValue: hasGerminalProductsOnly(snapshot)
      ? (getTotalPackageCount(snapshot) > 0 ? String(getTotalPackageCount(snapshot)) : null)
      : (getTotalAnimalCount(snapshot) > 0 ? String(getTotalAnimalCount(snapshot)) : null),
    origin: snapshot.countryOfOrigin || 'Not applicable',
    arrivalDate: formatDateForDashboard(snapshot.arrivalDateAtPort),
    statusText: 'Draft',
    createdAt: existingDraft ? existingDraft.createdAt : new Date().toISOString(),
    snapshot
  })

  return reference
}

function saveSubmittedNotification (sessionData) {
  if (!Array.isArray(sessionData.submittedNotifications)) {
    sessionData.submittedNotifications = []
  }

  const snapshot = cloneSubmittedNotificationSnapshot(sessionData)
  const submittedAt = new Date().toISOString()
  const amendingFrom = sessionData.amendingFrom || {}
  const amendedSubmittedId = String(amendingFrom.submittedId || '').trim()
  const amendedReference = String(amendingFrom.reference || snapshot.notificationReference || '').trim()
  const existingIndex = sessionData.submittedNotifications.findIndex((notification) =>
    (amendedSubmittedId && notification.id === amendedSubmittedId) ||
    (amendedReference && notification.reference === amendedReference)
  )
  const existingNotification = existingIndex > -1 ? sessionData.submittedNotifications[existingIndex] : null
  const submittedNotification = {
    id: existingNotification ? existingNotification.id : `submitted-${Date.now()}`,
    reference: snapshot.notificationReference || PROTOTYPE_NOTIFICATION_REFERENCE,
    commodities: getReviewAnimalDetailsCommodityCodes(snapshot),
    commodityLabel: getReviewAnimalDetailsCommonNames(snapshot),
    categoryLabel: hasGerminalProductsOnly(snapshot) ? 'Germinal products' : 'Live animals',
    quantityLabel: hasGerminalProductsOnly(snapshot) ? GERMINAL_QUANTITY_LABEL : 'Number of animals',
    quantityValue: hasGerminalProductsOnly(snapshot)
      ? (getTotalPackageCount(snapshot) > 0 ? String(getTotalPackageCount(snapshot)) : null)
      : (getTotalAnimalCount(snapshot) > 0 ? String(getTotalAnimalCount(snapshot)) : null),
    origin: snapshot.countryOfOrigin || 'Not applicable',
    arrivalDate: formatDateForDashboard(snapshot.arrivalDateAtPort),
    statusText: getConditionalSubmissionItems(snapshot).length
      ? 'Submitted action required'
      : 'Submitted',
    statusTagClass: getConditionalSubmissionItems(snapshot).length
      ? 'govuk-tag--orange'
      : 'govuk-tag--green',
    submittedAt,
    snapshot
  }

  if (existingIndex > -1) {
    sessionData.submittedNotifications.splice(existingIndex, 1, submittedNotification)
  } else {
    sessionData.submittedNotifications.unshift(submittedNotification)
  }

  if (Array.isArray(sessionData.draftNotifications)) {
    sessionData.draftNotifications = sessionData.draftNotifications.filter((notification) => notification.reference !== snapshot.notificationReference)
  }

  delete sessionData.amendingFrom
  delete sessionData.amendOriginalSnapshot
  delete sessionData.notificationStatus

  return submittedNotification.id
}

function isDesignRelease2SessionData (sessionData) {
  return Boolean(sessionData && (
    sessionData._isDesignRelease21Version
  ))
}

function getDesignReleaseBasePath (sessionData = {}) {
  if (sessionData._isTesting2Version) {
    return '/testing2'
  }

  if (sessionData._isEntryVersion) {
    return '/entry'
  }

  if (sessionData._isCrossJourneyVersion) {
    return '/cross-journey'
  }

  if (sessionData._isTesting4Version) {
    return '/testing4'
  }

  if (sessionData._isTesting3Version) {
    return '/testing3'
  }

  if (sessionData._isDesignRelease21Version) {
    return '/design-release-2.1'
  }

  return ''
}

function getAddressBookBasePathFromSession (sessionData = {}) {
  const versionBasePath = getDesignReleaseBasePath(sessionData)

  return versionBasePath ? `${versionBasePath}/address-book` : '/address-book'
}

function buildAddressBookHref (sessionData, suffix = '') {
  const basePath = getAddressBookBasePathFromSession(sessionData)

  if (!suffix) {
    return basePath
  }

  if (suffix.startsWith('?')) {
    return `${basePath}${suffix}`
  }

  const normalizedSuffix = suffix.startsWith('/') ? suffix : `/${suffix}`

  return `${basePath}${normalizedSuffix}`
}

function getDashboardBackLink (sessionData = {}) {
  if (isTestingSessionData(sessionData)) {
    return '/testing'
  }

  const designReleaseBasePath = getDesignReleaseBasePath(sessionData)

  if (designReleaseBasePath) {
    return designReleaseBasePath
  }

  return '/'
}

function buildDashboardNotificationViewHref (sessionData, options = {}) {
  const basePath = getDashboardBackLink(sessionData)
  const params = new URLSearchParams()

  if (options.submittedId) {
    params.set('submitted', options.submittedId)
  } else if (options.reference) {
    params.set('reference', options.reference)
  }

  const query = params.toString()

  return query ? `${basePath}/review-notification?${query}` : `${basePath}/review-notification`
}

function buildDashboardNotificationCopyHref (options = {}) {
  const params = new URLSearchParams()

  if (options.submittedId) {
    params.set('submitted', options.submittedId)
  } else if (options.reference) {
    params.set('reference', options.reference)
  }

  const query = params.toString()

  return query ? `/notifications/copy-as-new?${query}` : '/notifications/copy-as-new'
}

function buildDashboardNotificationDeleteHref (options = {}) {
  const params = new URLSearchParams()

  if (options.submittedId) {
    params.set('submitted', options.submittedId)
  } else if (options.reference) {
    params.set('reference', options.reference)
  }

  const query = params.toString()

  return query ? `/notifications/delete?${query}` : '/notifications/delete'
}

function buildDashboardNotificationAmendHref (options = {}) {
  const params = new URLSearchParams()

  if (options.submittedId) {
    params.set('submitted', options.submittedId)
  } else if (options.reference) {
    params.set('reference', options.reference)
  }

  const query = params.toString()

  return query ? `/notifications/amend?${query}` : '/notifications/amend'
}

function getDashboardNotificationSnapshotByReference (sessionData, reference) {
  const normalisedReference = String(reference || '').trim()

  if (!normalisedReference) {
    return null
  }

  const metadata = getDashboardNotificationMetadata(sessionData, normalisedReference)

  if (!metadata) {
    return null
  }

  return metadata.snapshot || buildDashboardNotificationSnapshot(metadata)
}

function getSubmittedNotificationById (sessionData, submittedId) {
  if (!submittedId) {
    return null
  }

  return (sessionData.submittedNotifications || []).find((notification) => notification.id === submittedId) || null
}

function deleteNotification (sessionData, options = {}) {
  const submittedId = String(options.submittedId || '').trim()
  const reference = String(options.reference || '').trim()

  if (submittedId && Array.isArray(sessionData.submittedNotifications)) {
    sessionData.submittedNotifications = sessionData.submittedNotifications.filter((notification) => notification.id !== submittedId)
  }

  if (reference) {
    if (Array.isArray(sessionData.draftNotifications)) {
      sessionData.draftNotifications = sessionData.draftNotifications.filter((notification) => notification.reference !== reference)
    }

    if (!Array.isArray(sessionData.deletedNotificationReferences)) {
      sessionData.deletedNotificationReferences = []
    }

    if (!sessionData.deletedNotificationReferences.includes(reference)) {
      sessionData.deletedNotificationReferences.push(reference)
    }

    if (Array.isArray(sessionData.submittedNotifications)) {
      sessionData.submittedNotifications = sessionData.submittedNotifications.filter((notification) => notification.reference !== reference)
    }
  }
}

function formatDashboardArrivalDate (value) {
  const date = parseArrivalDisplayDateToDate(value)

  if (!date) {
    return value || 'Not applicable'
  }

  const day = String(date.getDate()).padStart(2, '0')
  const month = String(date.getMonth() + 1).padStart(2, '0')

  return `${day}/${month}/${date.getFullYear()}`
}

function isDashboardGerminalNotification (notification) {
  const categoryLabel = String(notification.categoryLabel || '').trim().toLowerCase()

  if (categoryLabel.includes('germinal')) {
    return true
  }

  if (notification.snapshot && hasGerminalProductsOnly(notification.snapshot)) {
    return true
  }

  return false
}

function isCommodityCodeLabel (value) {
  return /^\d[\d\s,]*$/.test(String(value || '').trim())
}

function getDashboardNotificationCommodityLabel (notification, commodityMap = {}) {
  const existing = String(notification.commodityLabel || '').trim()

  if (existing && !isCommodityCodeLabel(existing)) {
    return existing
  }

  if (notification.snapshot) {
    const names = getReviewAnimalDetailsCommonNames(notification.snapshot)

    if (names) {
      return names
    }
  }

  const mapped = commodityMap[notification.commodities]

  if (mapped) {
    return mapped
  }

  return existing && !isCommodityCodeLabel(existing) ? existing : 'Not applicable'
}

function getDashboardNotificationQuantity (notification, index = 0) {
  if (isDashboardGerminalNotification(notification)) {
    const snapshot = notification.snapshot
    const packagesFromSnapshot = snapshot ? getTotalPackageCount(snapshot) : 0
    let packageValue = String(notification.numberOfPackages || '').trim()

    if (!packageValue && (notification.quantityLabel === 'Number of packages' || notification.quantityLabel === GERMINAL_QUANTITY_LABEL)) {
      packageValue = String(notification.quantityValue || '').trim()
    }

    if (!packageValue && packagesFromSnapshot > 0) {
      packageValue = String(packagesFromSnapshot)
    }

    return {
      quantityLabel: GERMINAL_QUANTITY_LABEL,
      quantityValue: packageValue || 'Not applicable',
      numberOfAnimals: null
    }
  }

  const numberOfAnimals = notification.numberOfAnimals || String(8 + (index % 5))

  return {
    quantityLabel: notification.quantityLabel || 'Number of animals',
    quantityValue: notification.quantityValue || numberOfAnimals,
    numberOfAnimals
  }
}

function enrichDesignRelease2Notification (notification, index, sessionData = {}) {
  const consignees = [
    'Glen Keen Farm',
    'Northern Livestock Imports',
    'West Coast Animal Imports',
    'Britannia Trade Livestock',
    'Prime Livestock UK'
  ]
  const consignors = [
    'Monk Park Farm',
    'Green Valley Farm',
    'Oak Hill Farm',
    'Riverside Farm',
    'Valea Mare Farm'
  ]
  const commodityMap = {
    '010410, 010420': 'Goats and Sheep',
    '0102': 'Cattle',
    '0101': 'Horses',
    '0103': 'Pigs',
    '01061900': 'Camelids',
    '010511, 010512': 'Poultry',
    '010614': 'Rabbits',
    '010410': 'Sheep'
  }

  const reviewVariant = notification.reviewVariant || mapStatusTextToReviewVariant(notification.statusText)
  const notificationHasCategoryLabel = Boolean(notification.categoryLabel)
  const snapshot = notification.snapshot
  let categoryLabel = notification.categoryLabel || (
    snapshot && hasGerminalProductsOnly(snapshot)
      ? 'Germinal products'
      : 'Live animals'
  )
  let cardVariant = 'default'
  let statusDisplay = {
    type: 'text',
    text: notification.statusText,
    style: 'default'
  }
  let inspectionRequired = false
  let errorMessage = null

  if (reviewVariant === 'submitted') {
    statusDisplay = {
      type: 'text',
      text: 'Submitted',
      style: 'submitted'
    }
  } else if (reviewVariant === 'submission-complete') {
    statusDisplay = {
      type: 'text',
      text: 'Completed',
      style: 'completed'
    }
  } else if (reviewVariant === 'action-required') {
    cardVariant = 'error'
    statusDisplay = {
      type: 'tag',
      text: 'Action required',
      style: 'action-required'
    }
    errorMessage = getDashboardActionRequiredErrorMessage(notification, sessionData)
  } else if (reviewVariant === 'draft' && notification.isAmend) {
    // A submitted notification that is being amended (the Amend examples)
    statusDisplay = {
      type: 'tag',
      text: 'Amend',
      govukTag: true,
      govukTagClasses: 'govuk-tag--yellow'
    }
  } else if (reviewVariant === 'draft') {
    statusDisplay = {
      type: 'tag',
      text: 'Draft',
      style: 'draft'
    }
  }

  const preserveStatusVariant = reviewVariant === 'draft' || reviewVariant === 'submission-complete'

  if (!preserveStatusVariant && !notificationHasCategoryLabel && index % 6 === 3) {
    categoryLabel = 'Plants'
    cardVariant = 'default'
    statusDisplay = {
      type: 'text',
      text: 'Submitted',
      style: 'submitted'
    }
    errorMessage = null
  }

  if (!preserveStatusVariant && !notificationHasCategoryLabel && index % 6 === 4) {
    inspectionRequired = true
    statusDisplay = {
      type: 'text',
      text: 'Submitted',
      style: 'submitted'
    }
  }

  const actionDemoIndices = new Set([2, 8, 14, 20])
  const statusChangeDemoMap = {
    4: 'needs-inspection',
    7: 'passed-inspection',
    11: 'delayed'
  }
  const chosenForInspectionDemoIndices = new Set([5, 10, 16, 17, 22, 23])
  let finalCardVariant = cardVariant
  let finalStatusDisplay = statusDisplay
  let finalErrorMessage = errorMessage
  let finalInspectionRequired = inspectionRequired

  if (!preserveStatusVariant && actionDemoIndices.has(index)) {
    finalCardVariant = 'error'
    finalStatusDisplay = {
      type: 'tag',
      text: 'Action required',
      style: 'action-required'
    }
    finalErrorMessage = getDashboardActionRequiredErrorMessage(notification, sessionData)
  } else if (!preserveStatusVariant) {
    const statusChangeCategory = statusChangeDemoMap[index]

    if (statusChangeCategory === 'passed-inspection') {
      finalCardVariant = 'default'
      finalStatusDisplay = {
        type: 'text',
        text: 'Completed',
        style: 'completed'
      }
      finalErrorMessage = null
      finalInspectionRequired = false
    } else if (statusChangeCategory === 'needs-inspection') {
      finalCardVariant = 'default'
      finalStatusDisplay = {
        type: 'text',
        text: 'Submitted',
        style: 'submitted'
      }
      finalErrorMessage = null
      finalInspectionRequired = true
    } else if (statusChangeCategory === 'delayed') {
      finalCardVariant = 'error'
      finalStatusDisplay = {
        type: 'tag',
        text: 'Delayed',
        style: 'delayed'
      }
      finalErrorMessage = finalErrorMessage || 'Error message'
      finalInspectionRequired = false
    } else if (chosenForInspectionDemoIndices.has(index)) {
      finalCardVariant = 'default'
      finalStatusDisplay = {
        type: 'text',
        text: 'Submitted',
        style: 'submitted'
      }
      finalErrorMessage = null
      finalInspectionRequired = true
    }
  }

  const statusChangeCategory = statusChangeDemoMap[index] || null
  const chosenForInspection = chosenForInspectionDemoIndices.has(index) && !actionDemoIndices.has(index)
  const needsAction = finalCardVariant === 'error' && Boolean(finalErrorMessage) && finalStatusDisplay.style === 'action-required'
  const hasStatusChange = Boolean(statusChangeCategory)
  const delayCategory = needsAction && index === 2 ? 'today' : null

  let resolvedReviewVariant = reviewVariant

  if (finalStatusDisplay.style === 'submitted') {
    resolvedReviewVariant = 'submitted'
  } else if (finalStatusDisplay.style === 'completed') {
    resolvedReviewVariant = 'submission-complete'
  } else if (finalStatusDisplay.style === 'action-required') {
    resolvedReviewVariant = 'action-required'
  } else if (finalStatusDisplay.style === 'draft') {
    resolvedReviewVariant = 'draft'
  }

  const notificationForDisplay = {
    ...notification,
    categoryLabel
  }
  const quantity = getDashboardNotificationQuantity(notificationForDisplay, index)

  return {
    ...notification,
    consignee: notification.consignee || consignees[index % consignees.length],
    consignor: notification.consignor || consignors[index % consignors.length],
    categoryLabel,
    commodityLabel: getDashboardNotificationCommodityLabel(notificationForDisplay, commodityMap),
    ...quantity,
    arrivalDateDisplay: formatDashboardArrivalDate(notification.arrivalDate),
    cardVariant: finalCardVariant,
    statusDisplay: finalStatusDisplay,
    reviewVariant: resolvedReviewVariant,
    inspectionRequired: finalInspectionRequired,
    errorMessage: finalErrorMessage,
    needsAction,
    hasStatusChange,
    statusChangeCategory,
    chosenForInspection,
    delayCategory
  }
}

function getDashboardNotificationList (sessionData = {}) {
  const testingConsignees = [
    'Macdonald Osborne Inc',
    'Northern Livestock Imports',
    'West Coast Animal Imports',
    'Britannia Trade Livestock',
    'Prime Livestock UK'
  ]
  const testingConsignors = [
    'Wagner and Matthews',
    'Green Valley Farm',
    'Oak Hill Farm',
    'Riverside Farm',
    'Valea Mare Farm'
  ]

  const enrichTestingNotification = (notification, index) => {
    const statusText = notification.statusText || 'Draft'
    const normalisedStatus = statusText.toLowerCase()
    let statusTagClass = 'app-ipaffs-tag--draft'

    if (normalisedStatus === 'submitted') {
      statusTagClass = 'app-ipaffs-tag--submitted'
    } else if (normalisedStatus === 'in progress' || normalisedStatus === 'in-progress') {
      statusTagClass = 'app-ipaffs-tag--in-progress'
    } else if (normalisedStatus === 'approved' || normalisedStatus === 'complete') {
      statusTagClass = 'app-ipaffs-tag--approved'
    } else if (normalisedStatus === 'rejected') {
      statusTagClass = 'app-ipaffs-tag--rejected'
    }

    return {
      ...notification,
      consignee: notification.consignee || testingConsignees[index % testingConsignees.length],
      consignor: notification.consignor || testingConsignors[index % testingConsignors.length],
      statusTagClass
    }
  }

  const drafts = (sessionData.draftNotifications || []).map((notification, index) => {
    const snapshot = notification.snapshot || {}
    const mapped = {
      reference: notification.reference,
      commodities: notification.commodities,
      commodityLabel: notification.commodityLabel,
      categoryLabel: notification.categoryLabel,
      quantityLabel: notification.quantityLabel,
      quantityValue: notification.quantityValue,
      numberOfPackages: notification.numberOfPackages,
      snapshot,
      statusText: 'Draft',
      statusTagClass: 'app-ipaffs-tag--draft',
      statusModifier: 'draft',
      reviewVariant: 'draft',
      origin: notification.origin,
      arrivalDate: notification.arrivalDate,
      consignee: snapshot.consigneeAddress
        ? snapshot.consigneeAddress.name
        : null,
      consignor: snapshot.consignorAddress
        ? snapshot.consignorAddress.name
        : null,
      viewHref: isDesignRelease2SessionData(sessionData)
        ? buildDashboardNotificationViewHref(sessionData, { reference: notification.reference })
        : `/review-notification?reference=${encodeURIComponent(notification.reference)}`,
      copyHref: isDesignRelease2SessionData(sessionData)
        ? buildDashboardNotificationCopyHref({ reference: notification.reference })
        : null,
      deleteHref: isDesignRelease2SessionData(sessionData)
        ? buildDashboardNotificationDeleteHref({ reference: notification.reference })
        : null
    }

    return isDesignRelease2SessionData(sessionData)
      ? enrichDesignRelease2Notification(mapped, index, sessionData)
      : mapped
  })

  const submitted = (sessionData.submittedNotifications || []).map((notification, index) => {
    const snapshot = notification.snapshot || {}
    const reviewVariant = mapStatusTextToReviewVariant(notification.statusText)
    const errorMessage = reviewVariant === 'action-required'
      ? getSubmittedNotificationDashboardErrorMessage(snapshot, sessionData)
      : null
    const mapped = {
      reference: notification.reference,
      commodities: notification.commodities,
      commodityLabel: notification.commodityLabel,
      categoryLabel: notification.categoryLabel,
      quantityLabel: notification.quantityLabel,
      quantityValue: notification.quantityValue,
      numberOfPackages: notification.numberOfPackages,
      statusText: notification.statusText,
      statusTagClass: notification.statusTagClass,
      statusModifier: reviewVariant,
      reviewVariant,
      origin: notification.origin,
      arrivalDate: notification.arrivalDate,
      consignee: notification.consignee,
      consignor: notification.consignor,
      snapshot,
      errorMessage,
      viewHref: isDesignRelease2SessionData(sessionData)
        ? buildDashboardNotificationViewHref(sessionData, { submittedId: notification.id })
        : `/review-notification?submitted=${encodeURIComponent(notification.id)}`,
      copyHref: isDesignRelease2SessionData(sessionData)
        ? buildDashboardNotificationCopyHref({ submittedId: notification.id })
        : null,
      deleteHref: isDesignRelease2SessionData(sessionData)
        ? buildDashboardNotificationDeleteHref({ submittedId: notification.id })
        : null
    }

    return isTestingSessionData(sessionData)
      ? enrichTestingNotification(mapped, index)
      : isDesignRelease2SessionData(sessionData)
        ? enrichDesignRelease2Notification(mapped, index, sessionData)
        : mapped
  })

  const draftReferences = new Set(drafts.map((notification) => notification.reference))
  const submittedReferences = new Set(submitted.map((notification) => notification.reference))
  const deletedReferences = new Set(sessionData.deletedNotificationReferences || [])
  const staticNotifications = getStaticDashboardNotifications(sessionData)
    .map((notification, index) => {
      if (isTestingSessionData(sessionData)) {
        return enrichTestingNotification(notification, index + submitted.length)
      }

      const reference = toDesignReleaseDashboardReference(notification.reference, index, sessionData)
      const mapped = {
        ...notification,
        reference,
        statusModifier: notification.reviewVariant || mapStatusTextToReviewVariant(notification.statusText),
        viewHref: notification.isAmend
          ? `${getDashboardBackLink(sessionData)}/notifications/amend?reference=${encodeURIComponent(reference)}&resume=1`
          : isDesignRelease2SessionData(sessionData)
            ? buildDashboardNotificationViewHref(sessionData, { reference })
            : notification.viewHref,
        copyHref: isDesignRelease2SessionData(sessionData)
          ? buildDashboardNotificationCopyHref({ reference })
          : null,
        deleteHref: isDesignRelease2SessionData(sessionData)
          ? buildDashboardNotificationDeleteHref({ reference })
          : null
      }

      return isDesignRelease2SessionData(sessionData)
        ? enrichDesignRelease2Notification(mapped, index + submitted.length, sessionData)
        : mapped
    })
    .filter((notification) =>
      !draftReferences.has(notification.reference) &&
      !submittedReferences.has(notification.reference) &&
      !deletedReferences.has(notification.reference)
    )

  return [...drafts, ...submitted, ...staticNotifications]
}

function buildDashboardResultsText (start, end, total, options = {}) {
  if (options.testing) {
    if (!total) {
      return '0 results'
    }

    return `${total} results`
  }

  if (!total) {
    return 'Show 0 of 0 results'
  }

  return `Show ${start}-${end} of ${total} results`
}

function buildDashboardSortItems (selectedValue, options = {}) {
  const sortItems = options.testing
    ? [
        { value: 'arrival-newest', text: 'Arrival (newest to oldest)' },
        { value: 'arrival-oldest', text: 'Arrival (oldest to newest)' },
        { value: 'newest', text: 'Newest first' },
        { value: 'oldest', text: 'Oldest first' }
      ]
    : dashboardData.sortItems

  return sortItems.map((item) => ({
    ...item,
    selected: selectedValue === item.value || (!selectedValue && options.testing && item.value === 'arrival-newest')
  }))
}

function getSavedTemplates (sessionData = {}) {
  return Array.isArray(sessionData.savedTemplates) ? sessionData.savedTemplates : []
}

function getAllDashboardTemplates (sessionData = {}) {
  const deletedIds = new Set(sessionData.deletedTemplateIds || [])
  const savedTemplates = getSavedTemplates(sessionData).filter((template) => !deletedIds.has(template.id))
  const savedIds = new Set(savedTemplates.map((template) => template.id))

  const isAvailable = (template) => !deletedIds.has(template.id) && !savedIds.has(template.id)

  // Round 1 (Germinals), at /testing4, and Round 2 (Live animals), at
  // /testing3, have no example templates. They start as if the user has not
  // created any yet, and show only the ones saved in the session.
  if (isRound2TestingSessionData(sessionData)) {
    return savedTemplates
  }

  // Design release 2 shows its original templates and both sets of examples
  return [
    ...savedTemplates,
    ...dashboardTemplates.filter(isAvailable),
    ...(hasJourneyUpdates(sessionData)
      ? [...testing3DashboardTemplates, ...germinalDashboardTemplates].filter(isAvailable)
      : [])
  ]
}

function getDashboardTemplateById (templateId, sessionData = {}) {
  return getAllDashboardTemplates(sessionData).find((template) => template.id === templateId) || null
}

function buildTemplateIdFromName (title, sessionData = {}) {
  const base = String(title || 'template')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '') || 'template'
  const existingIds = new Set(getAllDashboardTemplates(sessionData).map((template) => template.id))

  if (!existingIds.has(base)) {
    return base
  }

  let suffix = 2
  while (existingIds.has(`${base}-${suffix}`)) {
    suffix += 1
  }

  return `${base}-${suffix}`
}

function buildTemplatePlaceFromSessionAddress (address) {
  if (!address || typeof address !== 'object') {
    return {
      name: '',
      lines: []
    }
  }

  return {
    name: address.name || '',
    lines: [...(address.addressLines || []), address.country].filter(Boolean)
  }
}

// The consignment addresses a template keeps, by session key prefix. The updated
// versions save each one separately so any of them can be left blank.
const TEMPLATE_BLANK_ADDRESS_TEXT = 'Not added'

const TEMPLATE_ADDRESS_SECTION_KEYS = [
  'placeOfOrigin',
  'consignor',
  'consignee',
  'importer',
  'placeOfDestination'
]

function buildTemplateAddressesFromSession (sessionData) {
  const addresses = {}

  TEMPLATE_ADDRESS_SECTION_KEYS.forEach((sectionKey) => {
    const place = buildTemplatePlaceFromSessionAddress(sessionData[`${sectionKey}Address`])

    addresses[sectionKey] = place.name ? place : null
  })

  return addresses
}

function buildTemplateFromSession (sessionData) {
  const title = String(sessionData.templateName || '').trim() || 'Untitled template'
  const commodityLabel = getReviewAnimalDetailsCommonNames(sessionData) || 'Not applicable'
  const speciesLabels = getSelectedSpeciesLabelsForReview(sessionData)
  const placeOfOrigin = buildTemplatePlaceFromSessionAddress(sessionData.placeOfOriginAddress)
  const contactAddress = buildTemplatePlaceFromSessionAddress(
    sessionData.contactAddressId
      ? getContactAddressById(sessionData.contactAddressId, sessionData)
      : null
  )
  const blankAddressText = hasJourneyUpdates(sessionData) ? TEMPLATE_BLANK_ADDRESS_TEXT : 'Not applicable'
  const consigneeName = sessionData.consigneeAddress && sessionData.consigneeAddress.name
    ? sessionData.consigneeAddress.name
    : blankAddressText
  const consignorName = sessionData.consignorAddress && sessionData.consignorAddress.name
    ? sessionData.consignorAddress.name
    : blankAddressText
  const totalAnimals = getTotalAnimalCount(sessionData)
  const totalPackages = getTotalPackageCount(sessionData)
  const transporter = sessionData.transporter || null
  const selectedSpecies = normalizeSelectedSpecies(sessionData.selectedSpecies)
  const animalIdentifiers = getAnimalIdentifiers(sessionData)

  return {
    id: sessionData.templateId || buildTemplateIdFromName(title, sessionData),
    categoryLabel: hasGerminalProductsOnly(sessionData) ? 'Germinal products' : 'Live animals',
    title,
    commodityLabel,
    origin: sessionData.countryOfOrigin || 'Not applicable',
    consignee: consigneeName,
    consignor: consignorName,
    dateCreated: formatDeclarationDate(),
    review: {
      countryOfOrigin: sessionData.countryOfOrigin || null,
      regionOfOriginCode: sessionData.regionOfOriginCode || 'N/A',
      internalReferenceNumber: sessionData.internalReference || 'N/A',
      commodityCode: getReviewAnimalDetailsCommodityCodes(sessionData) || '',
      commonName: commodityLabel,
      species: speciesLabels || '',
      reasonForImport: sessionData.importReason || null,
      purposeInTheMarket: sessionData.internalMarketPurpose || null,
      certifiedFor: sessionData.certificationPurpose || null,
      unweanedAnimals: sessionData.unweanedAnimals || null,
      storageTemperature: sessionData.storageTemperature || null,
      numberOfAnimals: totalAnimals > 0 ? String(totalAnimals) : null,
      numberOfPackages: totalPackages > 0 ? String(totalPackages) : null,
      grossWeight: getGrossWeightValue(sessionData) || null,
      selectedSpecies,
      commoditySelections: Array.isArray(sessionData.commoditySelections)
        ? sessionData.commoditySelections
        : [],
      numberOfAnimalsBySpecies: sessionData.numberOfAnimals || {},
      numberOfPackagesBySpecies: sessionData.numberOfPackages || {},
      germinalPackagesBySpecies: sessionData.germinalPackages || {},
      netWeight: sessionData.netWeight || {},
      packageType: sessionData.packageType || {},
      animalIdentifiers: Object.keys(animalIdentifiers).length
        ? JSON.parse(JSON.stringify(animalIdentifiers))
        : {},
      arrivalDateAtPort: isDesignRelease21TemplateCreate(sessionData)
        ? null
        : (sessionData.arrivalDateAtPort || null),
      portOfEntry: sessionData.portOfEntry || null,
      meansOfTransport: sessionData.meansOfTransport || null,
      transportIdentification: sessionData.transportIdentification || null,
      transportDocumentReference: sessionData.transportDocumentReference || null,
      // Answers that used to be dropped when a template was saved
      transitCountries: Array.isArray(sessionData.transitCountries)
        ? [...sessionData.transitCountries]
        : [],
      transhipmentDestinationCountry: sessionData.transhipmentDestinationCountry || null,
      transitDestinationCountry: sessionData.transitDestinationCountry || null,
      transitExitBorderControlPost: sessionData.transitExitBorderControlPost || null,
      temporaryAdmissionExitDate: sessionData.temporaryAdmissionExitDate || null,
      temporaryAdmissionPortOfExit: sessionData.temporaryAdmissionPortOfExit || null,
      permanentAddress: cloneCarriedOverValue(sessionData.permanentAddress) || null,
      permanentAddressId: sessionData.permanentAddressId || null,
      permanentAddressSameAsDestination: sessionData.permanentAddressSameAsDestination || null,
      permanentAddressSummary: cloneCarriedOverValue(sessionData.permanentAddressSummary) || null,
      permanentAnimalAddresses: cloneCarriedOverValue(sessionData.permanentAnimalAddresses) || {},
      transporter: transporter
        ? {
            id: transporter.id || sessionData.transporterId || null,
            name: transporter.name || null,
            address: transporter.address || null,
            country: getTransporterCountryLabel(sessionData) || null,
            approvalNumber: transporter.approvalNumber || null,
            type: transporter.type || null
          }
        : null,
      placeOfOrigin,
      contactAddress: contactAddress.name ? contactAddress : placeOfOrigin,
      useSameAddressForParties: true,
      ...(hasJourneyUpdates(sessionData)
        ? { addresses: buildTemplateAddressesFromSession(sessionData) }
        : {}),
      cphNumber: sessionData.cphNumber || null
    }
  }
}

function saveTemplateFromSession (sessionData) {
  if (!Array.isArray(sessionData.savedTemplates)) {
    sessionData.savedTemplates = []
  }

  const template = buildTemplateFromSession(sessionData)
  sessionData.savedTemplates = sessionData.savedTemplates.filter((item) => item.id !== template.id)
  sessionData.savedTemplates.unshift(template)

  return template
}

function generateTesting3NotificationReference (
  sessionData = {},
  type = getNotificationType(sessionData) === 'germinal-products' ? 'CHEDP' : 'CHEDA'
) {
  const existing = new Set([
    String(sessionData.notificationReference || '').trim(),
    ...(getStaticDashboardNotifications(sessionData).map((notification, index) =>
      toTesting3DashboardReference(notification.reference, index)
    )),
    ...((sessionData.draftNotifications || []).map((notification) =>
      String(notification.reference || '').trim()
    )),
    ...((sessionData.submittedNotifications || []).map((notification) =>
      String(notification.reference || '').trim()
    ))
  ].filter(Boolean))

  for (let attempt = 0; attempt < 25; attempt += 1) {
    const sequence = 7000000 + Math.floor(Math.random() * 3000000)
    const reference = formatNotificationReference(sequence, DRAFT_NOTIFICATION_YEAR, type)

    if (!existing.has(reference)) {
      return reference
    }
  }

  return formatNotificationReference(String(Date.now()).slice(-7), DRAFT_NOTIFICATION_YEAR, type)
}

function generateDesignReleaseNotificationReference (sessionData = {}) {
  if (isRound2TestingSessionData(sessionData)) {
    return generateTesting3NotificationReference(sessionData)
  }

  const existing = new Set([
    DESIGN_RELEASE_NOTIFICATION_REFERENCE,
    String(sessionData.notificationReference || '').trim(),
    ...(getStaticDashboardNotifications(sessionData).map((notification) =>
      String(notification.reference || '').trim()
    )),
    ...((sessionData.draftNotifications || []).map((notification) =>
      String(notification.reference || '').trim()
    )),
    ...((sessionData.submittedNotifications || []).map((notification) =>
      String(notification.reference || '').trim()
    ))
  ].filter(Boolean))

  for (let attempt = 0; attempt < 25; attempt += 1) {
    const code = Math.random()
      .toString(36)
      .toUpperCase()
      .replace(/[^A-Z0-9]/g, '')
      .padEnd(6, '0')
      .slice(0, 6)
    const reference = `GBN-AG-26-${code}`

    if (!existing.has(reference)) {
      return reference
    }
  }

  return `GBN-AG-26-${Date.now().toString(36).toUpperCase().slice(-6)}`
}

function normaliseTemplateSpeciesLabel (value) {
  return String(value || '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim()
}

function templateSpeciesLabelMatches (templateLabel, species) {
  const normalisedTemplate = normaliseTemplateSpeciesLabel(templateLabel)
  const normalisedLabel = normaliseTemplateSpeciesLabel(species.label)
  const normalisedCommonName = normaliseTemplateSpeciesLabel(species.commonName)

  if (!normalisedTemplate) {
    return false
  }

  if (
    normalisedTemplate === normalisedLabel ||
    (normalisedCommonName && normalisedTemplate === normalisedCommonName)
  ) {
    return true
  }

  if (
    normalisedLabel.includes(normalisedTemplate) ||
    normalisedTemplate.includes(normalisedLabel) ||
    (normalisedCommonName && (
      normalisedCommonName.includes(normalisedTemplate) ||
      normalisedTemplate.includes(normalisedCommonName)
    ))
  ) {
    return true
  }

  const templateTokens = normalisedTemplate.split(' ').filter(Boolean)
  const labelTokens = normalisedLabel.split(' ').filter(Boolean)

  return Boolean(
    templateTokens[0] &&
    labelTokens[0] &&
    templateTokens[0] === labelTokens[0] &&
    templateTokens[0].length > 3
  )
}

function getCommoditiesMatchingTemplateCode (commodityCode) {
  const code = String(commodityCode || '').trim()

  if (!code) {
    return []
  }

  return allCommodities.filter((commodity) =>
    commodity.code === code ||
    commodity.code.startsWith(code) ||
    code.startsWith(commodity.code)
  )
}

function resolveSpeciesIdsFromTemplateReview (review) {
  const matchingCommodities = getCommoditiesMatchingTemplateCode(review.commodityCode)
  const candidateCommodities = matchingCommodities.length ? matchingCommodities : allCommodities
  const speciesLabels = String(review.species || '')
    .split(',')
    .map((label) => label.trim())
    .filter(Boolean)
  const matchedIds = []

  function addSpeciesId (speciesId) {
    if (speciesId && !matchedIds.includes(speciesId)) {
      matchedIds.push(speciesId)
    }
  }

  speciesLabels.forEach((label) => {
    const exactMatches = []
    const fuzzyMatches = []

    candidateCommodities.forEach((commodity) => {
      commodity.species.forEach((species) => {
        const normalisedTemplate = normaliseTemplateSpeciesLabel(label)
        const normalisedLabel = normaliseTemplateSpeciesLabel(species.label)
        const normalisedCommonName = normaliseTemplateSpeciesLabel(species.commonName)
        const isExact = normalisedTemplate === normalisedLabel ||
          (normalisedCommonName && normalisedTemplate === normalisedCommonName)

        if (isExact) {
          exactMatches.push(species.id)
          return
        }

        if (templateSpeciesLabelMatches(label, species)) {
          fuzzyMatches.push(species.id)
        }
      })
    })

    if (exactMatches.length) {
      exactMatches.forEach(addSpeciesId)
      return
    }

    fuzzyMatches.forEach(addSpeciesId)
  })

  if (matchedIds.length) {
    return matchedIds
  }

  matchingCommodities.forEach((commodity) => {
    addSpeciesId(commodity.species[0] && commodity.species[0].id)
  })

  return matchedIds
}

function buildSessionAddressFromTemplatePlace (place) {
  if (!place || !place.name) {
    return null
  }

  const lines = [...(place.lines || [])]
  let country = ''

  if (lines.length && countryLabels.includes(lines[lines.length - 1])) {
    country = lines.pop()
  }

  return {
    name: place.name,
    addressLines: lines,
    country
  }
}

function mapTemplateCertificationPurpose (certifiedFor) {
  const value = String(certifiedFor || '').trim()

  if (certificationPurposeOptions.includes(value)) {
    return value
  }

  const aliases = {
    Breeding: 'Further keeping',
    'Breeding and/or production': 'Further keeping',
    Slaughter: 'Slaughter'
  }

  return aliases[value] || 'Further keeping'
}

function seedNotificationSessionFromTemplate (sessionData, template) {
  const review = template.review || {}
  const explicitSpeciesIds = Array.isArray(review.selectedSpecies)
    ? review.selectedSpecies.filter((speciesId) => Boolean(getSpeciesMatch(speciesId)))
    : []
  const speciesIds = explicitSpeciesIds.length
    ? explicitSpeciesIds
    : resolveSpeciesIdsFromTemplateReview(review)
  const regionOfOriginCode = String(review.regionOfOriginCode || '').trim()
  const regionParts = regionOfOriginCode.split('-')
  const regionSuffix = regionParts.length > 1 ? regionParts.slice(1).join('-') : regionOfOriginCode
  const address = buildSessionAddressFromTemplatePlace(review.placeOfOrigin)
  const internalReference = String(review.internalReferenceNumber || '').trim()

  sessionData.notificationReference = isRound2TestingSessionData(sessionData) && template.categoryLabel === 'Germinal products'
    ? generateTesting3NotificationReference(sessionData, 'CHEDP')
    : generateDesignReleaseNotificationReference(sessionData)
  sessionData.notificationStatus = 'Draft'
  sessionData.templateId = template.id
  sessionData.templateName = template.title
  sessionData.countryOfOrigin = review.countryOfOrigin || null
  sessionData.regionOfOriginRequired = regionOfOriginCode ? 'Yes' : 'No'
  sessionData.regionOfOriginCode = regionOfOriginCode || null
  sessionData.regionOfOriginCodeSuffix = regionOfOriginCode ? regionSuffix : null
  sessionData.internalReference = !internalReference || internalReference.toUpperCase() === 'N/A'
    ? null
    : internalReference

  applySpeciesSelectionToSession(sessionData, speciesIds)
  sessionData.notificationType = normaliseNotificationType(template.categoryLabel) || getNotificationType(sessionData)

  if (Array.isArray(review.commoditySelections) && review.commoditySelections.length) {
    sessionData.commoditySelections = review.commoditySelections
  }

  if (review.numberOfAnimalsBySpecies && typeof review.numberOfAnimalsBySpecies === 'object') {
    sessionData.numberOfAnimals = { ...review.numberOfAnimalsBySpecies }
  }

  if (review.numberOfPackagesBySpecies && typeof review.numberOfPackagesBySpecies === 'object') {
    sessionData.numberOfPackages = { ...review.numberOfPackagesBySpecies }
  }

  if (review.germinalPackagesBySpecies && typeof review.germinalPackagesBySpecies === 'object') {
    sessionData.germinalPackages = { ...review.germinalPackagesBySpecies }
  }

  if (review.netWeight && typeof review.netWeight === 'object') {
    sessionData.netWeight = { ...review.netWeight }
  }

  sessionData.grossWeight = String(review.grossWeight || '').trim() || getGrossWeightValue(sessionData)

  if (review.packageType && typeof review.packageType === 'object') {
    sessionData.packageType = { ...review.packageType }
  }

  if (review.animalIdentifiers && typeof review.animalIdentifiers === 'object') {
    sessionData.animalIdentifiers = JSON.parse(JSON.stringify(review.animalIdentifiers))
  }

  sessionData.importReason = review.reasonForImport || null
  sessionData.internalMarketPurpose = review.reasonForImport === 'Internal market'
    ? (review.purposeInTheMarket || null)
    : null
  sessionData.certificationPurpose = mapTemplateCertificationPurpose(review.certifiedFor)
  sessionData.storageTemperature = germinalTemperatureOptions.includes(review.storageTemperature)
    ? review.storageTemperature
    : null

  if (getUnweanedOptions(sessionData).length) {
    const unweanedAnimals = String(review.unweanedAnimals || '').trim()
    sessionData.unweanedAnimals = getUnweanedOptions(sessionData).includes(unweanedAnimals)
      ? unweanedAnimals
      : 'No'
  } else {
    sessionData.unweanedAnimals = null
  }

  if (review.addresses && typeof review.addresses === 'object') {
    // Saved address by address: one left out of the template stays blank.
    TEMPLATE_ADDRESS_SECTION_KEYS.forEach((sectionKey) => {
      const sectionAddress = buildSessionAddressFromTemplatePlace(review.addresses[sectionKey])

      if (!sectionAddress) {
        return
      }

      sessionData[`${sectionKey}Address`] = sectionAddress
      sessionData[`${sectionKey}AddressId`] = `template-${template.id}-${sectionKey}`
    })
  } else if (address) {
    const addressSections = TEMPLATE_ADDRESS_SECTION_KEYS

    addressSections.forEach((sectionKey) => {
      sessionData[`${sectionKey}Address`] = {
        name: address.name,
        addressLines: [...address.addressLines],
        country: address.country
      }
      sessionData[`${sectionKey}AddressId`] = `template-${template.id}-${sectionKey}`
    })
  }

  sessionData.cphNumber = review.cphNumber || null
  sessionData.portOfEntry = review.portOfEntry || null
  sessionData.meansOfTransport = review.meansOfTransport || null
  sessionData.transportIdentification = review.transportIdentification || null
  sessionData.transportDocumentReference = review.transportDocumentReference || null
  sessionData.arrivalDateAtPort = review.arrivalDateAtPort || null
  sessionData.transitCountries = Array.isArray(review.transitCountries) ? [...review.transitCountries] : []

  // The extra questions under "Main import reason" only apply to their reason
  sessionData.transhipmentDestinationCountry = review.reasonForImport === 'Transhipment or onward travel'
    ? (review.transhipmentDestinationCountry || null)
    : null
  sessionData.transitDestinationCountry = review.reasonForImport === 'Transit'
    ? (review.transitDestinationCountry || null)
    : null
  sessionData.transitExitBorderControlPost = review.reasonForImport === 'Transit'
    ? (review.transitExitBorderControlPost || null)
    : null
  sessionData.temporaryAdmissionExitDate = review.reasonForImport === 'Temporary admission horses'
    ? (review.temporaryAdmissionExitDate || null)
    : null
  sessionData.temporaryAdmissionPortOfExit = review.reasonForImport === 'Temporary admission horses'
    ? (review.temporaryAdmissionPortOfExit || null)
    : null

  if (review.permanentAddress) {
    sessionData.permanentAddress = cloneCarriedOverValue(review.permanentAddress)
  }
  if (review.permanentAddressId) {
    sessionData.permanentAddressId = review.permanentAddressId
  }
  if (review.permanentAddressSameAsDestination) {
    sessionData.permanentAddressSameAsDestination = review.permanentAddressSameAsDestination
  }
  if (review.permanentAddressSummary) {
    sessionData.permanentAddressSummary = cloneCarriedOverValue(review.permanentAddressSummary)
  }
  if (review.permanentAnimalAddresses && Object.keys(review.permanentAnimalAddresses).length) {
    sessionData.permanentAnimalAddresses = cloneCarriedOverValue(review.permanentAnimalAddresses)
  }

  if (review.transporter) {
    const transporterAddress = review.transporter.address
    if (review.transporter.id) {
      sessionData.transporterId = review.transporter.id
    }
    sessionData.transporter = {
      ...(review.transporter.id ? { id: review.transporter.id } : {}),
      name: review.transporter.name || null,
      address: Array.isArray(transporterAddress)
        ? transporterAddress.join(', ')
        : (transporterAddress || null),
      approvalNumber: review.transporter.approvalNumber || null,
      type: review.transporter.type || null
    }
  }

  const contactPlace = review.contactAddress || review.placeOfOrigin
  const contact = buildSessionAddressFromTemplatePlace(contactPlace)

  if (contact) {
    const contactAddress = {
      id: `template-${template.id}-contact`,
      name: contact.name,
      addressLines: contact.addressLines,
      country: contact.country
    }
    sessionData.contactAddedAddresses = [contactAddress]
    syncContactAddressSession(sessionData, contactAddress)
  }

  sessionData.errorList = null
  sessionData.errors = null
}

function buildTemplateAddressValue (address) {
  return {
    isAddress: true,
    name: address.name,
    lines: address.lines || []
  }
}

function buildTemplateSessionFromReview (review = {}) {
  const speciesIds = Array.isArray(review.selectedSpecies) && review.selectedSpecies.length
    ? review.selectedSpecies
    : resolveSpeciesIdsFromTemplateReview(review)
  const sessionLike = {
    selectedSpecies: speciesIds,
    commoditySelections: Array.isArray(review.commoditySelections) ? review.commoditySelections : [],
    numberOfAnimals: review.numberOfAnimalsBySpecies || {},
    numberOfPackages: review.numberOfPackagesBySpecies || {},
    germinalPackages: review.germinalPackagesBySpecies || {},
    netWeight: review.netWeight || {},
    packageType: review.packageType || {},
    animalIdentifiers: review.animalIdentifiers || {},
    storageTemperature: review.storageTemperature || null
  }

  if (!Object.keys(sessionLike.numberOfAnimals).length && review.numberOfAnimals && speciesIds.length === 1) {
    sessionLike.numberOfAnimals = {
      [speciesIds[0]]: String(review.numberOfAnimals)
    }
  }

  if (!Object.keys(sessionLike.numberOfPackages).length && review.numberOfPackages && speciesIds.length === 1) {
    sessionLike.numberOfPackages = {
      [speciesIds[0]]: String(review.numberOfPackages)
    }
  }

  if (!sessionLike.commoditySelections.length && speciesIds.length) {
    applySpeciesSelectionToSession(sessionLike, speciesIds)
  }

  return sessionLike
}

function buildTemplateCommodityCards (review = {}) {
  const sessionLike = buildTemplateSessionFromReview(review)
  const speciesIds = normalizeSelectedSpecies(sessionLike.selectedSpecies)

  if (!speciesIds.length) {
    const commodityTitle = review.commodityCode
      ? `${formatReviewValueOrNa(review.commonName)} (${review.commodityCode})`
      : formatReviewValueOrNa(review.commonName)

    return [{
      id: 'template-commodity-details',
      title: commodityTitle,
      speciesBlocks: [{
        speciesLabel: formatReviewValueOrNa(review.species || review.commonName),
        rows: [
          { key: 'Number of animals', value: formatReviewValueOrNa(review.numberOfAnimals) },
          { key: GERMINAL_QUANTITY_LABEL, value: formatReviewValueOrNa(review.numberOfPackages) }
        ],
        identification: null,
        identificationError: null
      }]
    }]
  }

  const speciesSections = buildReviewSpeciesSections(sessionLike)
  return buildDesignRelease2CommodityCards(sessionLike, speciesSections, true)
}

function withTemplateReviewChangeAction (card, changeHref) {
  if (!card) {
    return card
  }

  if (!changeHref) {
    return {
      ...card,
      headerAction: null,
      changeHref: null
    }
  }

  return {
    ...card,
    changeHref,
    headerAction: {
      type: 'change',
      href: changeHref
    }
  }
}

function getTemplateReviewChangeHref (templateId, section) {
  if (!templateId || !section) {
    return null
  }

  return `/templates/${templateId}/change/${section}`
}

const TEMPLATE_REVIEW_CHANGE_SECTIONS = {
  '/origin-of-the-import': 'origin-of-the-import',
  '/what-are-you-importing': 'what-are-you-importing',
  '/reason-for-import': 'reason-for-import',
  '/consignment-details': 'consignment-details',
  '/consignment-gross-weight': 'consignment-gross-weight',
  '/animal-identification-details': 'animal-identification-details',
  '/additional-animal-details': 'additional-animal-details',
  '/arrival-details': 'arrival-details',
  '/transit-countries': 'transit-countries',
  '/transporter': 'transporter',
  '/roles-and-addresses': 'roles-and-addresses',
  '/contact-address-for-consignment': 'contact-address-for-consignment'
}

function remapReviewHrefForTemplate (href, templateId) {
  if (!href || !templateId) {
    return href
  }

  const path = String(href).split('?')[0]
  const section = TEMPLATE_REVIEW_CHANGE_SECTIONS[path]

  return section ? getTemplateReviewChangeHref(templateId, section) : href
}

function remapTemplateReviewPresentation (value, templateId) {
  if (Array.isArray(value)) {
    return value.map((item) => remapTemplateReviewPresentation(item, templateId))
  }

  if (!value || typeof value !== 'object') {
    return value
  }

  const next = {}

  Object.keys(value).forEach((key) => {
    const nested = value[key]

    if ((key === 'href' || key === 'changeHref') && typeof nested === 'string') {
      next[key] = remapReviewHrefForTemplate(nested, templateId)
      return
    }

    next[key] = remapTemplateReviewPresentation(nested, templateId)
  })

  return next
}

function buildTemplateReviewSessionData (template, requestSession = {}) {
  const sessionLike = {
    _isDesignRelease21Version: requestSession._isDesignRelease21Version,
    _isTesting2Version: requestSession._isTesting2Version,
    _isTesting3Version: requestSession._isTesting3Version,
    _isTesting4Version: requestSession._isTesting4Version,
    _isEntryVersion: requestSession._isEntryVersion,
    _isCrossJourneyVersion: requestSession._isCrossJourneyVersion,
    isCreatingTemplate: true
  }

  seedNotificationSessionFromTemplate(sessionLike, template)
  sessionLike.isCreatingTemplate = true

  return sessionLike
}

function buildTemplateCheckAnswersPresentation (template, requestSession = {}) {
  const sessionLike = buildTemplateReviewSessionData(template, requestSession)
  const viewModel = clearReviewViewModelErrors(getReviewNotificationViewModel(sessionLike))

  return remapTemplateReviewPresentation(
    buildDesignRelease2ReviewPresentation(viewModel, sessionLike, false, 'journey'),
    template.id
  )
}

function buildTemplateReviewViewModel (template, basePath = '/design-release-2.1', options = {}) {
  const review = template.review || {}
  const templateId = template.id
  const hideArrivalDate = Boolean(options.hideArrivalDate)
  const addressValue = buildTemplateAddressValue(review.placeOfOrigin || { name: '', lines: [] })
  const contactAddressValue = review.contactAddress
    ? buildTemplateAddressValue(review.contactAddress)
    : addressValue
  const transporter = review.transporter || {}
  const commodityChangeHref = getTemplateReviewChangeHref(templateId, 'consignment-details')
  const identificationChangeHref = getTemplateReviewChangeHref(templateId, 'animal-identification-details')
  const commodityCards = buildTemplateCommodityCards(review).map((card) => {
    const withChange = withTemplateReviewChangeAction(card, commodityChangeHref)

    return {
      ...withChange,
      speciesBlocks: (card.speciesBlocks || []).map((block) => ({
        ...block,
        rows: (block.rows || []).map((row) => ({
          ...row,
          showChange: false
        })),
        identification: block.identification
          ? {
            ...block.identification,
            changeHref: identificationChangeHref
          }
          : null
      }))
    }
  })

  const transporterAddress = (() => {
    if (!transporter.address) {
      return 'Not applicable'
    }

    if (typeof transporter.address === 'string') {
      return {
        isAddress: true,
        name: '',
        lines: transporter.address.split('\n').map((line) => line.trim()).filter(Boolean)
      }
    }

    if (Array.isArray(transporter.address)) {
      return {
        isAddress: true,
        name: '',
        lines: transporter.address
      }
    }

    return formatReviewValueOrNa(transporter.address)
  })()

  return {
    importDetailsCard: withTemplateReviewChangeAction({
      id: 'template-import-details',
      title: 'Origin of import',
      rows: [
        { key: 'Country of origin', value: formatReviewValueOrNa(review.countryOfOrigin) },
        { key: 'Region of origin code', value: formatReviewValueOrNa(review.regionOfOriginCode) },
        { key: 'Internal reference number', value: formatReviewValueOrNa(review.internalReferenceNumber) }
      ]
    }, getTemplateReviewChangeHref(templateId, 'origin-of-the-import')),
    animalDetailsCard: withTemplateReviewChangeAction({
      id: 'template-animal-details',
      title: 'What are you importing?',
      rows: [
        { key: 'Commodity code', value: formatCommodityCodeWithCommonName(review.commodityCode, review.commonName) },
        { key: 'Species', value: formatReviewValueOrNa(review.species) }
      ]
    }, getTemplateReviewChangeHref(templateId, 'what-are-you-importing')),
    importReasonCard: withTemplateReviewChangeAction({
      id: 'template-import-reason',
      title: 'Additional animal details',
      rows: [
        { key: 'Main import reason', value: formatReviewValueOrNa(review.reasonForImport) },
        { key: 'Purpose in the market', value: formatReviewValueOrNa(review.purposeInTheMarket) }
      ]
    }, getTemplateReviewChangeHref(templateId, 'reason-for-import')),
    commodityCards,
    additionalAnimalDetailsCard: hasGerminalProductsOnly(buildTemplateSessionFromReview(review))
      ? withTemplateReviewChangeAction({
        id: 'template-additional-animal-details',
        title: 'Additional details',
        rows: [
          { key: 'Certified for', value: 'Germinal products' }
        ]
      }, null)
      : withTemplateReviewChangeAction({
        id: 'template-additional-animal-details',
        title: 'Additional animal details',
        rows: [
          { key: 'Certified for', value: formatReviewValueOrNa(review.certifiedFor) }
        ]
      }, getTemplateReviewChangeHref(templateId, 'additional-animal-details')),
    arrivalDetailsCard: withTemplateReviewChangeAction({
      id: 'template-arrival-details',
      title: 'Arrival details',
      rows: [
        ...(hideArrivalDate
          ? []
          : [{ key: 'Arrival date at destination', value: formatReviewValueOrNa(review.arrivalDateAtPort) }]),
        { key: 'Port of entry', value: formatReviewValueOrNa(review.portOfEntry) },
        { key: 'Means of transport to the port of entry', value: formatReviewValueOrNa(review.meansOfTransport) },
        { key: 'Transport identification', value: formatReviewValueOrNa(review.transportIdentification) },
        { key: 'Transport document reference', value: formatReviewValueOrNa(review.transportDocumentReference) }
      ]
    }, getTemplateReviewChangeHref(templateId, 'arrival-details')),
    transportDetailsCard: withTemplateReviewChangeAction({
      id: 'template-transport-details',
      title: 'Transport details',
      rows: [
        { key: 'Name', value: formatReviewValueOrNa(transporter.name) },
        { key: 'Address', value: transporterAddress },
        { key: 'Country', value: formatReviewValueOrNa(transporter.country) },
        { key: 'Approval number', value: formatReviewValueOrNa(transporter.approvalNumber) },
        { key: 'Type', value: formatReviewValueOrNa(transporter.type) }
      ]
    }, getTemplateReviewChangeHref(templateId, 'transporter')),
    addressesCard: withTemplateReviewChangeAction({
      id: 'template-addresses',
      title: 'Import details',
      rows: [
        { key: 'Place of origin', value: addressValue },
        { key: 'Consignor', value: addressValue },
        { key: 'Consignee', value: addressValue },
        { key: 'Importer', value: addressValue },
        { key: 'Place of destination', value: addressValue }
      ]
    }, getTemplateReviewChangeHref(templateId, 'roles-and-addresses')),
    contactAddressCard: withTemplateReviewChangeAction({
      id: 'template-contact-address',
      title: 'Contact address',
      rows: [
        { key: 'Contact address', value: contactAddressValue }
      ]
    }, getTemplateReviewChangeHref(templateId, 'contact-address-for-consignment'))
  }
}

// `options.entryType` limits the list to one notification type, for the
// "Sign-in to dashboard" version
function templateMatchesEntryType (template, entryType) {
  const isGerminal = String(template.categoryLabel || '').toLowerCase().includes('germinal')

  if (entryType === 'germinal-products') {
    return isGerminal
  }

  if (entryType === 'live-animals') {
    return !isGerminal
  }

  // Types with no journey yet have no templates
  return false
}

function getDashboardTemplatesViewModel (query = {}, sessionData = {}, options = {}) {
  const sort = (query.sort || '').trim()
  const basePath = getDesignReleaseBasePath(sessionData) || '/design-release-2.1'
  const allTemplates = getAllDashboardTemplates(sessionData)
  const templates = (options.entryType
    ? allTemplates.filter((template) => templateMatchesEntryType(template, options.entryType))
    : allTemplates
  ).map((template) => ({
    categoryLabel: template.categoryLabel,
    title: template.title,
    commodityLabel: template.commodityLabel,
    origin: template.origin,
    consignee: template.consignee,
    consignor: template.consignor,
    viewHref: `${basePath}/templates/${template.id}`,
    createHref: `${basePath}/templates/${template.id}/use`
  }))

  return {
    templates,
    sort,
    sortItems: buildDashboardSortItems(sort),
    resultsText: buildDashboardResultsText(1, templates.length, templates.length)
  }
}

function renderViewTemplatePage (req, res) {
  if (!isDesignRelease2SessionData(req.session.data)) {
    return res.redirect('/')
  }

  const template = getDashboardTemplateById(req.params.templateId, req.session.data)

  if (!template) {
    return res.redirect('/templates')
  }

  const basePath = getDesignReleaseBasePath(req.session.data) || '/design-release-2.1'
  const editHref = `${basePath}/templates/${template.id}/edit`
  const successMessage = req.session.data.templateReviewSuccessMessage || null

  if (successMessage) {
    delete req.session.data.templateReviewSuccessMessage
  }

  clearTemplateReviewEditState(req.session.data)

  const isDr21 = isDesignRelease21SessionData(req.session.data)

  return res.render('view-template', {
    serviceNavActive: 'templates',
    pageName: template.title,
    template,
    showActions: true,
    dr2Review: isDr21
      ? buildTemplateCheckAnswersPresentation(template, req.session.data)
      : null,
    templateReview: buildTemplateReviewViewModel(template, basePath, {
      hideArrivalDate: isDr21
    }),
    dateCreated: template.dateCreated || '15 April 2026',
    useHref: `${basePath}/templates/${template.id}/use`,
    editHref,
    deleteHref: `${basePath}/templates/${template.id}/delete`,
    backLink: '/templates',
    successMessage
  })
}

function handleChangeTemplateSectionPage (req, res) {
  if (!isDesignRelease2SessionData(req.session.data)) {
    return res.redirect('/')
  }

  const template = getDashboardTemplateById(req.params.templateId, req.session.data)

  if (!template) {
    return res.redirect('/templates')
  }

  const allowedSections = [
    'origin-of-the-import',
    'what-are-you-importing',
    'reason-for-import',
    'consignment-details',
    'consignment-gross-weight',
    'animal-identification-details',
    'additional-animal-details',
    'arrival-details',
    'transit-countries',
    'transporter',
    'roles-and-addresses',
    'contact-address-for-consignment'
  ]
  const section = String(req.params.section || '').trim()

  if (!allowedSections.includes(section)) {
    return res.redirect(`/templates/${template.id}`)
  }

  resetNotificationJourneySession(req.session.data)
  seedNotificationSessionFromTemplate(req.session.data, template)
  req.session.data.isCreatingTemplate = true
  req.session.data.isEditingTemplateFromReview = true
  req.session.data.editingTemplateId = template.id
  req.session.data.templateId = template.id
  req.session.data.templateName = template.title
  req.session.data.notificationStatus = 'Draft'

  return res.redirect(`/${section}?from=template-review`)
}

function handleEditTemplatePage (req, res) {
  if (!isDesignRelease2SessionData(req.session.data)) {
    return res.redirect('/')
  }

  const template = getDashboardTemplateById(req.params.templateId, req.session.data)

  if (!template) {
    return res.redirect('/templates')
  }

  resetNotificationJourneySession(req.session.data)
  seedNotificationSessionFromTemplate(req.session.data, template)
  req.session.data.isCreatingTemplate = true
  req.session.data.notificationStatus = 'Draft'
  req.session.data.templateName = template.title

  return res.redirect('/notification-hub')
}

function renderDiscardTemplatePage (req, res) {
  if (!isDesignRelease2SessionData(req.session.data) || !isCreatingTemplateJourney(req.session.data)) {
    return res.redirect('/templates')
  }

  const title = String(req.session.data.templateName || '').trim() || 'this template'

  return res.render('delete-template', {
    serviceNavActive: 'templates',
    pageName: 'Delete this template?',
    confirmText: 'Confirm that you want to delete this template.',
    template: { title },
    summaryRows: buildDeleteTemplateSummaryRows(title),
    backLink: '/review-notification',
    deleteAction: '/templates/discard'
  })
}

function handleDiscardTemplatePage (req, res) {
  if (!isDesignRelease2SessionData(req.session.data)) {
    return res.redirect('/templates')
  }

  const title = String(req.session.data.templateName || '').trim() || 'Template'

  resetNotificationJourneySession(req.session.data)
  req.session.data.templatesSuccessMessage = `${title} has been deleted.`

  return res.redirect('/templates')
}

function renderDeleteTemplatePage (req, res) {
  if (!isDesignRelease2SessionData(req.session.data)) {
    return res.redirect('/')
  }

  const templateId = String(req.params.templateId || '').trim()
  const template = getDashboardTemplateById(templateId, req.session.data)

  if (!template) {
    return res.redirect('/templates')
  }

  const basePath = getDesignReleaseBasePath(req.session.data) || '/design-release-2.1'

  return res.render('delete-template', {
    serviceNavActive: 'templates',
    pageName: 'Delete this template?',
    confirmText: 'Confirm that you want to delete this template.',
    template,
    summaryRows: buildDeleteTemplateSummaryRows(template.title),
    backLink: `/templates/${template.id}`,
    deleteAction: `${basePath}/templates/${template.id}/delete`
  })
}

function handleDeleteTemplatePage (req, res) {
  if (!isDesignRelease2SessionData(req.session.data)) {
    return res.redirect('/')
  }

  const templateId = String(req.params.templateId || '').trim()
  const template = getDashboardTemplateById(templateId, req.session.data)

  if (!template) {
    return res.redirect('/templates')
  }

  const savedTemplates = getSavedTemplates(req.session.data)
  const isSavedTemplate = savedTemplates.some((item) => item.id === templateId)

  if (isSavedTemplate) {
    req.session.data.savedTemplates = savedTemplates.filter((item) => item.id !== templateId)
  } else {
    if (!Array.isArray(req.session.data.deletedTemplateIds)) {
      req.session.data.deletedTemplateIds = []
    }

    if (!req.session.data.deletedTemplateIds.includes(templateId)) {
      req.session.data.deletedTemplateIds.push(templateId)
    }
  }

  req.session.data.templatesSuccessMessage = `${template.title} has been deleted.`

  return res.redirect('/templates')
}

function handleViewTemplatePage (req, res) {
  if (!isDesignRelease2SessionData(req.session.data)) {
    return res.redirect('/')
  }

  return res.redirect(`/templates/${req.params.templateId}`)
}

function buildDashboardDateRangeItems (selectedValue = '', options = {}) {
  return [
    { value: 'today', text: 'Today', checked: selectedValue === 'today' },
    { value: 'tomorrow', text: 'Tomorrow', checked: selectedValue === 'tomorrow' },
    {
      value: 'next-seven-days',
      text: options.numericSeven ? 'Next 7 days' : 'Next seven days',
      checked: selectedValue === 'next-seven-days'
    }
  ]
}

function buildDashboardTypeFilterItems (selectedValue = '', options = {}) {
  const items = [
    { value: '', text: 'Select one', selected: !selectedValue },
    { value: 'live-animals', text: 'Live animals', selected: selectedValue === 'live-animals' }
  ]

  if (!options.hidePlants) {
    items.push({ value: 'plants', text: 'Plants', selected: selectedValue === 'plants' })
  }

  items.push({
    value: 'products-of-animal-origin',
    text: 'Products of animal origin',
    selected: selectedValue === 'products-of-animal-origin'
  })

  return items
}

function buildDashboardStatusFilterItems (selectedValue = '', options = {}) {
  const items = [
    { value: '', text: 'Select one', selected: !selectedValue }
  ]

  // Where the dashboard uses Draft, Amend, Submitted and Past labels, the
  // filter offers exactly those statuses
  if (options.matchCardLabels) {
    items[0].text = 'All statuses'
    items.push(
      { value: 'draft', text: 'Draft', selected: selectedValue === 'draft' },
      { value: 'amend', text: 'Amend', selected: selectedValue === 'amend' },
      { value: 'submitted', text: 'Submitted', selected: selectedValue === 'submitted' },
      { value: 'past', text: 'Past', selected: selectedValue === 'past' }
    )

    return items
  }

  if (!options.hideDraft) {
    items.push({ value: 'draft', text: 'Draft', selected: selectedValue === 'draft' })
  }

  items.push(
    { value: 'action-required', text: 'Action required', selected: selectedValue === 'action-required' },
    { value: 'submitted', text: 'Submitted', selected: selectedValue === 'submitted' },
    // Called "Past" where the dashboard tab and status label are called Past
    { value: 'completed', text: options.usePastLabel ? 'Past' : 'Completed', selected: selectedValue === 'completed' }
  )

  return items
}

function getDashboardViewModel (sessionData = {}, query = {}) {
  const isTesting = isTestingSessionData(sessionData)
  const isDr2 = isDesignRelease2SessionData(sessionData)
  const isDr21 = isDesignRelease21SessionData(sessionData)
  const tab = (query.tab || 'in-progress').trim()
  const sort = (query.sort || '').trim()
  const dateRange = (query.dateRange || '').trim()
  const startDate = (query.startDate || '').trim()
  const endDate = (query.endDate || '').trim()
  let typeFilter = (query.type || '').trim()
  let statusFilter = (query.status || '').trim()

  if (isDr21 && typeFilter === 'plants') {
    typeFilter = ''
  }

  if (isDr21 && statusFilter === 'completed') {
    statusFilter = 'past'
  }

  if (isDr21 && !['draft', 'amend', 'submitted', 'past'].includes(statusFilter)) {
    statusFilter = ''
  }

  // "Only show notifications that need action" checkbox
  const needsActionFilter = isDr21 && String(query.needsAction || '').trim() === '1'
  const filtersActive = Boolean(statusFilter || needsActionFilter) && isDr21
  const filterParams = {}

  if (isDr21 && statusFilter) {
    filterParams.status = statusFilter
  }

  if (needsActionFilter) {
    filterParams.needsAction = '1'
  }
  const requestedPage = Math.max(1, Number(query.page) || 1)
  const pageSize = dashboardData.pageSize
  const category = (query.category || '').trim()
  const search = (query.search || '').trim()
  const activeSearch = isRound2TestingSessionData(sessionData) ? search : ''
  const allNotifications = getDashboardNotificationList(sessionData)
    .filter((notification) => notificationMatchesDashboardCategory(notification, category))
    .filter((notification) => !activeSearch || notificationMatchesDashboardSearch(notification, activeSearch))
  const actionNotifications = isDr2
    ? getDashboardActionNotifications(sessionData)
      .filter((notification) => notificationMatchesDashboardCategory(notification, category))
    : []
  const statusChangeNotifications = isDr2
    ? getDashboardStatusChangeNotifications(sessionData)
      .filter((notification) => notificationMatchesDashboardCategory(notification, category))
    : []
  const inspectionNotifications = isDr2
    ? getDashboardInspectionNotifications(sessionData)
      .filter((notification) => notificationMatchesDashboardCategory(notification, category))
    : []
  const validTabs = new Set(['in-progress', 'drafts', 'completed'])
  const activeTab = validTabs.has(tab) ? tab : 'in-progress'
  const inProgressNotifications = allNotifications.filter((notification) =>
    notification.reviewVariant === 'submitted' || notification.reviewVariant === 'action-required'
  )
  const draftNotifications = allNotifications.filter((notification) => notification.reviewVariant === 'draft')
  const completedNotifications = allNotifications.filter((notification) => notification.reviewVariant === 'submission-complete')
  const tabNotifications = activeTab === 'drafts'
    ? draftNotifications
    : activeTab === 'completed'
      ? completedNotifications
      : inProgressNotifications
  const matchesStatusFilter = (notification) => {
    if (!filtersActive) {
      return true
    }

    if (needsActionFilter && notification.reviewVariant !== 'action-required') {
      return false
    }

    if (statusFilter === 'draft') {
      return notification.reviewVariant === 'draft' && !notification.isAmend
    }

    if (statusFilter === 'amend') {
      return notification.reviewVariant === 'draft' && Boolean(notification.isAmend)
    }

    if (statusFilter === 'submitted') {
      return notification.reviewVariant === 'submitted' || notification.reviewVariant === 'action-required'
    }

    if (statusFilter === 'past') {
      return notification.reviewVariant === 'submission-complete'
    }

    return true
  }
  // Search and the status filters look across every tab
  const visibleNotifications = (activeSearch || filtersActive)
    ? [...inProgressNotifications, ...draftNotifications, ...completedNotifications].filter(matchesStatusFilter)
    : tabNotifications
  const totalCount = visibleNotifications.length
  const totalPages = Math.max(1, Math.ceil(totalCount / pageSize))
  const currentPage = Math.min(requestedPage, totalPages)
  const startIndex = (currentPage - 1) * pageSize
  const endIndex = Math.min(startIndex + pageSize, totalCount)
  const notifications = visibleNotifications.slice(startIndex, endIndex).map((notification) => {
    if (!isDr21) {
      return notification
    }

    // The label follows the notification, not the tab, so search results that
    // mix tabs are labelled correctly too.
    if (notification.reviewVariant === 'submitted' || notification.reviewVariant === 'action-required') {
      return {
        ...notification,
        statusDisplay: {
          type: 'tag',
          text: 'Submitted',
          govukTag: true
        }
      }
    }

    if (notification.reviewVariant === 'submission-complete') {
      return {
        ...notification,
        statusDisplay: {
          type: 'tag',
          text: 'Past',
          govukTag: true,
          govukTagClasses: 'govuk-tag--green'
        }
      }
    }

    return notification
  })
  const dashboardListPath = getDashboardListPath(sessionData, category)
  const categoryHeading = DASHBOARD_CATEGORIES[category] && DASHBOARD_CATEGORIES[category].heading
  // Round 2 (Live animals) and Round 1 (Germinals) head their dashboards
  // "Your import notifications", with the category as the heading of the list
  // below. Design release 2 and the Sign-in to dashboard version use the
  // import type as the H1, with "Notifications" heading the list.
  const usesYourImportNotificationsHeading = (
    (sessionData._isTesting3Version && category === 'live-animals') ||
    (sessionData._isTesting4Version && category === 'germinal-products')
  )
  const dashboardPageHeading = usesYourImportNotificationsHeading
    ? 'Your import notifications'
    : categoryHeading || 'Live animals and germinal products'
  const dashboardSectionHeading = (
    isDesignRelease21OnlySessionData(sessionData) && categoryHeading
  )
    ? 'Notifications'
    : categoryHeading || 'Notifications'
  const actionsHref = category ? `/actions?category=${encodeURIComponent(category)}` : '/actions'
  const changesHref = category ? `/changes?category=${encodeURIComponent(category)}` : '/changes'

  return {
    activeTab,
    tabItems: [
      {
        id: 'in-progress',
        text: isDr21 ? 'Submitted' : 'In progress',
        count: inProgressNotifications.length,
        href: dashboardListPath
      },
      {
        id: 'drafts',
        text: isDr21 ? 'Draft and Amend' : 'Drafts',
        count: draftNotifications.length,
        href: `${dashboardListPath}?tab=drafts`
      },
      {
        id: 'completed',
        text: isDr21 ? 'Past' : 'Completed',
        count: completedNotifications.length,
        href: `${dashboardListPath}?tab=completed`
      }
    ],
    notificationSectionHeading: activeSearch
      ? 'Search results'
      : filtersActive
        ? 'Filtered results'
        : activeTab === 'drafts'
        ? 'Draft notifications'
        : activeTab === 'completed'
          ? (isDr21 ? 'Past notifications' : 'Completed notifications')
          : (isDr21 ? 'Submitted notifications' : 'Notifications in progress'),
    notificationSectionDescription: isDr21 && !activeSearch && !filtersActive
      ? (activeTab === 'drafts'
        ? 'Notifications you have started but not submitted, and notifications that are being amended.'
        : activeTab === 'completed'
          ? 'Notifications that have been processed. They move here 2 weeks after the commodity arrival date.'
          : 'Notifications you have submitted. You can still change them and add documents.')
      : null,
    glanceCounts: isDr2
      ? {
        actionNeeded: actionNotifications.length,
        statusChange: statusChangeNotifications.length,
        chosenForInspection: inspectionNotifications.length
      }
      : null,
    alertCounts: {
      alerts: 0,
      errors: 0,
      messages: 0
    },
    delayFilters: isDr2
      ? [
        { value: 'today', label: 'Today', count: 1 },
        { value: 'next-three-days', label: 'Next 3 days', count: 0 },
        { value: 'already-delayed', label: 'Already delayed', count: 1 }
      ]
      : null,
    delayFilterItems: isDr2
      ? [
        { value: 'today', html: '<span class="app-dr2-dashboard-filter-radios__option">Today</span><span class="app-dr2-dashboard-filter-radios__count">(1)</span>' },
        { value: 'next-three-days', html: '<span class="app-dr2-dashboard-filter-radios__option">Next 3 days</span><span class="app-dr2-dashboard-filter-radios__count">(0)</span>' },
        { value: 'already-delayed', html: '<span class="app-dr2-dashboard-filter-radios__option">Already delayed</span><span class="app-dr2-dashboard-filter-radios__count">(1)</span>' }
      ]
      : null,
    statusChangeFilters: isDr2
      ? [
        { value: 'last-24-hours', label: 'Last 24 hours', count: 0 },
        { value: 'last-3-days', label: 'Last 3 days', count: 2 }
      ]
      : null,
    statusChangeFilterItems: isDr2
      ? [
        { value: 'last-24-hours', html: '<span class="app-dr2-dashboard-filter-radios__option">Last 24 hours</span><span class="app-dr2-dashboard-filter-radios__count">(0)</span>' },
        { value: 'last-3-days', html: '<span class="app-dr2-dashboard-filter-radios__option">Last 3 days</span><span class="app-dr2-dashboard-filter-radios__count">(2)</span>' }
      ]
      : null,
    dateRange,
    dateRangeItems: isDr2 ? buildDashboardDateRangeItems(dateRange, { numericSeven: isDr21 }) : null,
    startDate,
    endDate,
    typeFilter,
    typeFilterItems: isDr2 && !category
      ? buildDashboardTypeFilterItems(typeFilter, { hidePlants: isDr21 })
      : null,
    statusFilter,
    statusFilterItems: isDr2 ? buildDashboardStatusFilterItems(statusFilter, { matchCardLabels: isDr21 }) : null,
    needsActionFilter,
    filtersActive,
    filterResultCount: totalCount,
    clearFiltersHref: buildDashboardPageHref(1, sort, activeTab, dashboardListPath, activeSearch),
    additionalFiltersOpen: isDr2 && Boolean(dateRange || startDate || endDate || typeFilter || statusFilter || needsActionFilter),
    notifications,
    sort,
    sortItems: buildDashboardSortItems(sort, { testing: isTesting }),
    search,
    searchResultCount: totalCount,
    clearSearchHref: buildDashboardPageHref(1, sort, activeTab, dashboardListPath),
    resultsText: buildDashboardResultsText(startIndex + 1, endIndex, totalCount, { testing: isTesting }),
    pagination: buildDashboardPagination(currentPage, totalPages, sort, activeTab, dashboardListPath, activeSearch, filterParams),
    currentPage,
    dashboardListPath,
    dashboardPageHeading,
    dashboardSectionHeading,
    dashboardCategory: category,
    actionsHref,
    changesHref,
    createNotificationHref: category
      ? `/create-notification?category=${encodeURIComponent(category)}`
      : '/create-notification'
  }
}

function renderOverallDashboardPage (req, res) {
  if (!isDesignRelease21SessionData(req.session.data)) {
    return renderDashboardPage(req, res)
  }

  return res.render('dashboard-home', {
    serviceNavActive: 'dashboard',
    messagesHref: '#',
    messageCount: 12,
    createNotificationHref: '/create-notification',
    templatesHref: '/templates',
    liveAnimals: {
      dashboardHref: '/live-animals',
      tasksHref: '/actions?category=live-animals',
      updatesHref: '/changes?category=live-animals',
      actionNeeded: 4,
      statusChange: 8
    },
    germinal: {
      dashboardHref: '/germinal-products',
      tasksHref: '/actions?category=germinal-products',
      updatesHref: '/changes?category=germinal-products',
      actionNeeded: 2,
      statusChange: 1
    },
    plants: {
      dashboardHref: '#',
      tasksHref: '#',
      updatesHref: '#',
      inspectionHref: '#',
      actionNeeded: 4,
      statusChange: 4,
      inspectionRequired: 6
    }
  })
}

function renderDashboardPage (req, res) {
  const successMessage = req.session.data.dashboardSuccessMessage || null
  const journeyBasePath = res.locals.journeyBasePath || ''
  const category = getDashboardCategoryFromRequest(req)
  const backLink = isDesignRelease21SessionData(req.session.data)
    ? '/'
    : (journeyBasePath ? `${journeyBasePath}/index` : '/index')

  if (successMessage) {
    delete req.session.data.dashboardSuccessMessage
  }

  return res.render('dashboard', {
    serviceNavActive: 'dashboard',
    backLink,
    successMessage,
    ...getDashboardViewModel(req.session.data, { ...req.query, category })
  })
}

function renderDashboardTemplatesPage (req, res) {
  if (!isDesignRelease2SessionData(req.session.data)) {
    return res.redirect('/')
  }

  const successMessage = req.session.data.templatesSuccessMessage || null

  if (successMessage) {
    delete req.session.data.templatesSuccessMessage
  }

  return res.render('dashboard-templates', {
    serviceNavActive: 'templates',
    successMessage,
    ...getDashboardTemplatesViewModel(req.query, req.session.data, {
      entryType: res.locals.isEntryVersion ? res.locals.entryType : null
    })
  })
}

function isCreatingTemplateJourney (sessionData) {
  return Boolean(sessionData && sessionData.isCreatingTemplate)
}

// The updated versions let any answer be left blank or cleared while a template is
// created or edited. An answer that has been entered must still be valid.
// Full validation is back once the template is used to start a notification,
// because that is a normal notification journey.
function allowsBlankJourneyAnswers (sessionData) {
  return hasJourneyUpdates(sessionData) && isCreatingTemplateJourney(sessionData)
}

// Returns a page's validation result. In a template in the updated versions it keeps only
// the errors for answers that were entered: `submittedValues` maps an error
// key to the value the user gave, and an error is dropped when that value is
// blank or not listed.
function applyJourneyValidation (sessionData, validation, submittedValues = {}) {
  if (!allowsBlankJourneyAnswers(sessionData)) {
    return validation
  }

  const errors = {}

  Object.keys(validation.errors || {}).forEach((key) => {
    const value = submittedValues[key]

    if (value != null && String(value).trim() !== '') {
      errors[key] = validation.errors[key]
    }
  })

  const keptTexts = new Set(Object.values(errors).map((error) => error.text))

  return {
    ...validation,
    errors,
    errorList: (validation.errorList || []).filter((item) => keptTexts.has(item.text))
  }
}

// Error keys are "<prefix>-<speciesId>", so the values are keyed the same way.
function keyValuesBySpecies (prefix, valuesBySpecies = {}) {
  const keyed = {}

  Object.keys(valuesBySpecies).forEach((speciesId) => {
    keyed[`${prefix}-${speciesId}`] = valuesBySpecies[speciesId]
  })

  return keyed
}

function isDesignRelease21TemplateCreate (sessionData) {
  return isDesignRelease21SessionData(sessionData) && isCreatingTemplateJourney(sessionData)
}

// The import type a new template belongs to, where the version already knows
// it: the chosen type in Sign-in to dashboard, live animals in Round 2 (Live
// animals) and germinal products in Round 1 (Germinals). Design release 2 has
// one Templates page for both types, so it still asks.
function getTemplateNotificationTypeFromVersion (req, res) {
  if (res.locals.isEntryVersion) {
    return normaliseNotificationType(res.locals.entryType) || null
  }

  if (isTesting4SessionData(req.session.data)) {
    return 'germinal-products'
  }

  if (isTesting3SessionData(req.session.data)) {
    return 'live-animals'
  }

  return null
}

function renderCreateTemplatePage (req, res) {
  if (!isDesignRelease2SessionData(req.session.data)) {
    return res.redirect('/')
  }

  const isDr21 = isDesignRelease21SessionData(req.session.data)

  if (isDr21 && String(req.query.new || '') === '1') {
    const knownType = getTemplateNotificationTypeFromVersion(req, res)

    resetNotificationJourneySession(req.session.data)
    req.session.data.isCreatingTemplate = true

    // Templates are created inside one import type, so the "what are you
    // importing" question is skipped when the version already knows the type
    if (knownType) {
      req.session.data.notificationType = knownType
      req.session.data.notificationStatus = 'Draft'
      req.session.data.templateTypeKnownFromVersion = true
      return res.redirect('/templates/create')
    }

    return res.redirect('/notification-type')
  }

  // Only keep the name when the user is mid-create and navigates back to this page.
  // After a template is saved, starting create again must show an empty name field.
  const isContinuingCreate = isCreatingTemplateJourney(req.session.data)
  const templateName = isContinuingCreate
    ? String(req.session.data.templateName || '').trim()
    : ''

  if (!isContinuingCreate) {
    delete req.session.data.templateName
  }

  const makingTemplateFromNotification = Boolean(req.session.data.makingTemplateFromNotification)

  return res.render('create-template', {
    serviceNavActive: 'templates',
    templateName,
    makingTemplateFromNotification,
    cancelHref: makingTemplateFromNotification ? '/notifications/make-template/cancel' : null,
    backLink: req.session.data.makeTemplateBackLink ||
      (isDr21 && getNotificationType(req.session.data) && !req.session.data.templateTypeKnownFromVersion
        ? '/notification-type'
        : '/templates')
  })
}

function handleCreateTemplatePage (req, res) {
  if (!isDesignRelease2SessionData(req.session.data)) {
    return res.redirect('/')
  }

  const templateName = String(req.body.templateName || '').trim()
  const notificationType = getNotificationType(req.session.data)

  if (req.session.data.makingTemplateFromNotification) {
    req.session.data.templateName = templateName
    req.session.data.isCreatingTemplate = true
    req.session.data.notificationStatus = 'Draft'

    return res.redirect('/review-notification')
  }

  resetNotificationJourneySession(req.session.data)
  req.session.data.templateName = templateName
  req.session.data.isCreatingTemplate = true
  req.session.data.notificationStatus = 'Draft'

  if (notificationType) {
    req.session.data.notificationType = notificationType
  }

  return res.redirect('/origin-of-the-import')
}

function handleSaveTemplateFromHub (req, res) {
  if (!isDesignRelease2SessionData(req.session.data)) {
    return res.redirect('/')
  }

  const savedTemplate = saveTemplateFromSession(req.session.data)
  const successMessage = `${savedTemplate.title} saved to templates.`

  resetNotificationJourneySession(req.session.data)
  req.session.data.templatesSuccessMessage = successMessage
  delete req.session.data.templateName
  delete req.session.data.isCreatingTemplate

  return res.redirect('/templates')
}

function getDashboardActionsViewModel (sessionData = {}, query = {}) {
  const sort = (query.sort || '').trim()
  const skipDelayFilter = isDesignRelease21SessionData(sessionData)
  const delayFilter = skipDelayFilter ? '' : (query.delayFilter || '').trim()
  const category = (query.category || '').trim()
  const requestedPage = Math.max(1, Number(query.page) || 1)
  const pageSize = dashboardData.pageSize
  const actionNotifications = getDashboardActionNotifications(sessionData)
    .filter((notification) => notificationMatchesDashboardCategory(notification, category))
  const filteredNotifications = delayFilter
    ? actionNotifications.filter((notification) => notification.delayCategory === delayFilter)
    : actionNotifications
  const totalCount = filteredNotifications.length
  const totalPages = Math.max(1, Math.ceil(totalCount / pageSize))
  const currentPage = Math.min(requestedPage, totalPages)
  const startIndex = (currentPage - 1) * pageSize
  const endIndex = Math.min(startIndex + pageSize, totalCount)
  const notifications = filteredNotifications.slice(startIndex, endIndex)

  return {
    backLink: category
      ? getDashboardListPath(sessionData, category)
      : getDashboardBackLink(sessionData),
    delayFilterItems: skipDelayFilter
      ? null
      : buildDashboardActionsDelayFilterItems(actionNotifications, delayFilter),
    notifications,
    sort,
    sortItems: buildDashboardSortItems(sort),
    resultsText: buildDashboardResultsText(startIndex + 1, endIndex, totalCount),
    pagination: buildDashboardActionsPagination(currentPage, totalPages, sort, delayFilter, category),
    currentPage,
    delayFilter,
    dashboardCategory: category
  }
}

function renderDashboardActionsPage (req, res) {
  if (!isDesignRelease2SessionData(req.session.data)) {
    return res.redirect('/')
  }

  return res.render('dashboard-actions', {
    serviceNavActive: 'dashboard',
    ...getDashboardActionsViewModel(req.session.data, req.query)
  })
}

function getDashboardChangesViewModel (sessionData = {}, query = {}) {
  const category = (query.category || '').trim()

  return {
    backLink: category
      ? getDashboardListPath(sessionData, category)
      : getDashboardBackLink(sessionData),
    sections: getDashboardChangesSections(sessionData, category)
  }
}

function renderDashboardChangesPage (req, res) {
  if (!isDesignRelease2SessionData(req.session.data)) {
    return res.redirect('/')
  }

  return res.render('dashboard-changes', {
    serviceNavActive: 'dashboard',
    ...getDashboardChangesViewModel(req.session.data, req.query)
  })
}

function getDashboardInspectionViewModel (sessionData = {}, query = {}) {
  const sort = (query.sort || '').trim()
  const requestedPage = Math.max(1, Number(query.page) || 1)
  const pageSize = dashboardData.pageSize
  const inspectionNotifications = getDashboardInspectionNotifications(sessionData)
  const totalCount = inspectionNotifications.length
  const totalPages = Math.max(1, Math.ceil(totalCount / pageSize))
  const currentPage = Math.min(requestedPage, totalPages)
  const startIndex = (currentPage - 1) * pageSize
  const endIndex = Math.min(startIndex + pageSize, totalCount)
  const notifications = inspectionNotifications.slice(startIndex, endIndex)

  return {
    backLink: getDashboardBackLink(sessionData),
    notifications,
    sort,
    sortItems: buildDashboardSortItems(sort),
    resultsText: buildDashboardResultsText(startIndex + 1, endIndex, totalCount),
    pagination: buildDashboardInspectionPagination(currentPage, totalPages, sort),
    currentPage
  }
}

function renderDashboardInspectionPage (req, res) {
  if (!isDesignRelease2SessionData(req.session.data)) {
    return res.redirect('/')
  }

  return res.render('dashboard-inspection', {
    serviceNavActive: 'dashboard',
    ...getDashboardInspectionViewModel(req.session.data, req.query)
  })
}

function buildAddressBookPageHref (page, searchQuery, typeFilter, options = {}) {
  const params = new URLSearchParams()

  if (options.category) {
    params.set('category', options.category)
  }

  if (searchQuery) {
    params.set('search', searchQuery)
  }

  if (typeFilter) {
    params.set('type', typeFilter)
  }

  if (page > 1) {
    params.set('page', String(page))
  }

  const queryString = params.toString()
  const basePath = options.basePath || '/address-book'

  return queryString ? `${basePath}?${queryString}` : basePath
}

function buildAddressBookPagination (currentPage, totalPages, searchQuery, typeFilter, options = {}) {
  if (totalPages <= 1) {
    return {
      items: null,
      next: null,
      previous: null
    }
  }

  const items = []

  for (let page = 1; page <= totalPages; page++) {
    items.push({
      number: String(page),
      href: buildAddressBookPageHref(page, searchQuery, typeFilter, options),
      current: page === currentPage
    })
  }

  return {
    items,
    next: currentPage < totalPages
      ? {
          href: buildAddressBookPageHref(currentPage + 1, searchQuery, typeFilter, options),
          text: 'Next'
        }
      : null,
    previous: currentPage > 1
      ? {
          href: buildAddressBookPageHref(currentPage - 1, searchQuery, typeFilter, options),
          text: 'Previous'
        }
      : null
  }
}

function buildAddressBookResultsText (start, end, total) {
  if (!total) {
    return 'Showing 0 of 0'
  }

  return `Showing ${start}-${end} of ${total}`
}

function buildAddressBookTypeItems (selectedValue, categoryId = null) {
  if (categoryId === 'transporter') {
    return [
      {
        value: '',
        text: 'All types',
        selected: !selectedValue
      },
      {
        value: 'Commercial',
        text: 'Commercial',
        selected: selectedValue === 'Commercial'
      },
      {
        value: 'Private',
        text: 'Private',
        selected: selectedValue === 'Private'
      }
    ]
  }

  const allowedTypes = categoryId && addressBookData.categories[categoryId]
    ? new Set(addressBookData.categories[categoryId].types)
    : null

  return addressBookData.types
    .filter((option) => !option.value || !allowedTypes || allowedTypes.has(option.value))
    .map((option) => ({
      value: option.value,
      // Tabbed address book: the dropdown is a filter, so the empty choice reads "All types"
      text: !option.value && categoryId ? 'All types' : option.text,
      selected: selectedValue === option.value
    }))
}

function addressMatchesAddressBookTypeFilter (address, typeFilter) {
  if (!typeFilter) {
    return true
  }

  if (address.category === 'transporter' || address.type === 'transporter') {
    return address.typeLabel === typeFilter
  }

  const addressTypes = Array.isArray(address.types) && address.types.length
    ? address.types
    : [address.type].filter(Boolean)

  return addressTypes.includes(typeFilter)
}

function buildAddressBookAddressTypeSelectItems (selectedValue) {
  return [
    {
      value: '',
      text: 'Select one',
      selected: !selectedValue
    },
    ...addressBookAddressTypes
      .filter((item) => !item.divider)
      .map((item) => ({
        value: item.value,
        text: item.text,
        selected: selectedValue === item.value
      }))
  ]
}

function getAddressBookAddresses (sessionData = {}) {
  const addresses = getAddressBookAddressesBeforeInferredTypes(sessionData)

  return sessionData.inferredAddressTypes
    ? applyInferredAddressTypes(addresses, sessionData)
    : addresses
}

const INFERRED_ADDRESS_TYPE_GROUPS = [
  ['place-of-origin', 'consignor', 'consignor-or-exporter', 'exporter'],
  ['place-of-destination', 'consignee', 'importer']
]

function getInferredAddressTypeGroup (type) {
  return INFERRED_ADDRESS_TYPE_GROUPS.find((group) => group.includes(type)) || null
}

function normaliseInferredAddressTypes (types) {
  // "Consignor or exporter" and "Exporter" are the consignor type
  return [...new Set(types.map((type) => (type === 'consignor-or-exporter' || type === 'exporter') ? 'consignor' : type))]
}

// Experimental "address types added as you use them": the example data holds
// the same name and address once per use. Show each as one entry with all of
// its types, then add any types it has been given by being chosen in the journey.
function applyInferredAddressTypes (addresses, sessionData) {
  const tags = sessionData.inferredAddressTypeTags || {}
  const merged = []
  const byKey = {}

  addresses.forEach((address) => {
    const group = getInferredAddressTypeGroup((address.types || [])[0])
    const lines = Array.isArray(address.addressLines) && address.addressLines.length
      ? address.addressLines.join(',')
      : (address.address || '')
    const key = group
      ? [group[0], address.name, lines, address.country].map((part) => String(part || '').trim().toLowerCase()).join('|')
      : null

    if (key && byKey[key]) {
      byKey[key].types = [...byKey[key].types, ...(address.types || [])]
      return
    }

    const copy = { ...address, types: [...(address.types || [])] }

    if (key) {
      byKey[key] = copy
    }

    merged.push(copy)
  })

  return merged.map((address) => {
    const types = normaliseInferredAddressTypes([...address.types, ...(tags[address.id] || [])])
    const typeLabels = types.map((type) => addressBookData.typeLabels[type] || type)

    return {
      ...address,
      type: types[0],
      types,
      typeLabels,
      typeLabel: typeLabels.join(', '),
      category: addressBookData.getAddressCategoryId(types[0]),
      categoryIds: addressBookData.getAddressCategoryIds({ types, type: types[0] }),
      searchText: `${address.searchText || ''} ${typeLabels.join(' ')}`.toLowerCase()
    }
  })
}

function getAddressBookAddressesBeforeInferredTypes (sessionData = {}) {
  const deletedIds = new Set(sessionData.addressBookDeletedAddressIds || [])
  const updatedEntries = sessionData.addressBookUpdatedEntries || {}

  return [
    ...(sessionData.addressBookAddedAddresses || []),
    ...addressBookData.addresses.filter((address) => !deletedIds.has(address.id))
  ].map((address) => {
    const updated = updatedEntries[address.id]
    const merged = updated
      ? {
        ...address,
        ...updated,
        viewHref: buildAddressBookHref(sessionData, `/${address.id}`)
      }
      : {
        ...address,
        viewHref: buildAddressBookHref(sessionData, `/${address.id}`)
      }
    const types = Array.isArray(merged.types) && merged.types.length
      ? merged.types
      : [merged.type].filter(Boolean)
    const typeLabels = Array.isArray(merged.typeLabels) && merged.typeLabels.length
      ? merged.typeLabels
      : types.map((type) => addressBookData.typeLabels[type] || merged.typeLabel || type)
    const primaryType = types[0] || merged.type

    return {
      ...merged,
      type: primaryType,
      types,
      typeLabels,
      typeLabel: merged.typeLabel || typeLabels.join(', '),
      category: merged.category || addressBookData.getAddressCategoryId(primaryType),
      categoryIds: merged.categoryIds || addressBookData.getAddressCategoryIds({ types, type: primaryType })
    }
  })
}

function findAddressBookEntry (addressId, sessionData = {}) {
  return getAddressBookAddresses(sessionData)
    .find((address) => address.id === addressId) || null
}

function buildAddressBookReturnQuery (returnPath, addressBookBasePath = '/address-book') {
  if (!returnPath || returnPath === addressBookBasePath || returnPath === '/address-book') {
    return ''
  }

  return `?return=${encodeURIComponent(returnPath)}`
}

function buildAddressViewHref (addressId, returnTo, addressBookBasePath = '/address-book') {
  const baseHref = `${addressBookBasePath}/${encodeURIComponent(addressId)}`

  if (returnTo && returnTo.startsWith('/') && !returnTo.startsWith('//')) {
    return `${baseHref}?return=${encodeURIComponent(returnTo)}`
  }

  return baseHref
}

function normalizeAddressBookReturnPath (path, addressBookBasePath) {
  if (
    addressBookBasePath &&
    addressBookBasePath !== '/address-book' &&
    (path === '/address-book' || path.startsWith('/address-book/'))
  ) {
    return `${addressBookBasePath}${path.slice('/address-book'.length)}`
  }

  return path
}

function getSafeReturnPath (returnTo, fallback = '/address-book', addressBookBasePath = null) {
  const path = (returnTo || '').trim()
  const versionedAddressBookBasePath = addressBookBasePath || (
    fallback.endsWith('/address-book') ? fallback : null
  )

  if (path.startsWith('/') && !path.startsWith('//')) {
    return normalizeAddressBookReturnPath(path, versionedAddressBookBasePath)
  }

  return fallback
}

function getAllConsignmentAddresses (sessionData = {}) {
  return [
    ...(sessionData.consignmentAddedAddresses || []),
    ...consignmentAddresses
  ]
}

function findViewableAddress (addressId, sessionData = {}) {
  const normalisedId = (addressId || '').trim()

  if (!normalisedId) {
    return null
  }

  const addressBookAddress = getAddressBookAddresses(sessionData)
    .find((address) => address.id === normalisedId)

  if (addressBookAddress) {
    return addressBookAddress
  }

  const consignmentAddress = getAllConsignmentAddresses(sessionData)
    .find((address) => address.id === normalisedId)

  if (consignmentAddress) {
    return consignmentAddress
  }

  const contactAddress = getContactAddresses(sessionData)
    .find((address) => address.id === normalisedId)

  if (contactAddress) {
    return contactAddress
  }

  const transporter = getAllTransporters(sessionData).find((item) => item.id === normalisedId)

  if (transporter) {
    return transporter
  }

  return null
}

function resolveAddressBookDetails (address) {
  if (address.details) {
    return address.details
  }

  if (address.addressLines) {
    return addressBookLookupAddresses.buildManualFieldsFromAddress({
      name: address.name,
      addressLines: address.addressLines,
      country: address.country,
      email: address.email,
      telephone: address.telephone || address.phone
    }, 0)
  }

  const baseId = address.id
    .replace(/-duplicate-\d+$/, '')
    .replace(/-\d+$/, '')

  const lookupAddress = addressBookLookupAddresses.getAddressById(baseId)

  if (lookupAddress?.manual) {
    return lookupAddress.manual
  }

  if (address.address) {
    return addressBookLookupAddresses.buildManualFieldsFromAddress({
      name: address.name,
      addressLines: [address.address],
      country: address.country || ''
    }, 0)
  }

  return {
    nameOrOrganisation: address.name || '',
    addressLine1: '',
    addressLine2: '',
    townOrCity: '',
    county: '',
    postcode: '',
    country: address.country || '',
    email: address.email || '',
    phone: address.telephone || address.phone || ''
  }
}

function buildAddressBookViewSummaryRows (details) {
  const rows = [
    {
      key: { text: 'Name or organisation name' },
      value: { text: details.nameOrOrganisation || '' }
    },
    {
      key: { text: 'Address line 1' },
      value: { text: details.addressLine1 || '' }
    }
  ]

  if (details.addressLine2) {
    rows.push({
      key: { text: 'Address line 2 (optional)' },
      value: { text: details.addressLine2 }
    })
  }

  rows.push({
    key: { text: 'Town or city' },
    value: { text: details.townOrCity || '' }
  })

  if (details.county) {
    rows.push({
      key: { text: 'County (optional)' },
      value: { text: details.county }
    })
  }

  rows.push(
    {
      key: { text: 'Postcode or Zip code' },
      value: { text: details.postcode || '' }
    },
    {
      key: { text: 'Country' },
      value: { text: details.country || '' }
    },
    {
      key: { text: 'Email address' },
      value: { text: details.email || '' }
    },
    {
      key: { text: 'Phone number' },
      value: { text: details.phone || '' }
    }
  )

  return rows
}

function getAddressBookEntryViewModel (addressId, sessionData = {}, options = {}) {
  const address = findViewableAddress(addressId, sessionData)

  if (!address) {
    return null
  }

  const addressBookEntry = findAddressBookEntry(addressId, sessionData)
  const details = resolveAddressBookDetails(address)
  const addressBookBasePath = options.addressBookBasePath || getAddressBookBasePathFromSession(sessionData)
  const backLink = options.backLink || addressBookBasePath
  const returnQuery = buildAddressBookReturnQuery(backLink, addressBookBasePath)
  const encodedAddressId = encodeURIComponent(addressId)

  return {
    serviceNavActive: 'address-book',
    backLink,
    addressId,
    pageHeading: address.name,
    summaryRows: buildAddressBookViewSummaryRows(details),
    canManage: Boolean(addressBookEntry),
    editHref: addressBookEntry ? `${addressBookBasePath}/${encodedAddressId}/edit${returnQuery}` : null,
    deleteHref: addressBookEntry ? `${addressBookBasePath}/${encodedAddressId}/delete${returnQuery}` : null
  }
}

function cameFromNotificationAddressSelection (returnTo, addressBookBasePath) {
  const path = String(returnTo || '').trim().split('?')[0].split('#')[0]

  if (!path.startsWith('/') || path.startsWith('//')) {
    return false
  }

  const addressBookPaths = [addressBookBasePath, '/address-book'].filter(Boolean)

  return !addressBookPaths.some((base) => path === base || path.startsWith(`${base}/`))
}

function renderAddressBookViewPage (req, res) {
  const addressBookBasePath = getAddressBookBasePath(res)
  const backLink = getSafeReturnPath(req.query.return, addressBookBasePath)
  const viewModel = getAddressBookEntryViewModel(
    req.params.addressId,
    req.session.data,
    { backLink, addressBookBasePath }
  )

  if (!viewModel) {
    return res.redirect(backLink)
  }

  const addressBookEntry = hasJourneyUpdates(req.session.data)
    ? findAddressBookEntry(req.params.addressId, req.session.data)
    : null
  const useLabels = addressBookEntry ? getAddressBookEntryUseLabels(addressBookEntry).filter(Boolean) : []

  if (useLabels.length) {
    viewModel.summaryRows = [
      ...viewModel.summaryRows,
      {
        key: { text: 'Address can be used for' },
        value: { html: useLabels.map(escapeHtml).join('<br>') }
      }
    ]
  }

  return res.render('address-book-view', {
    ...viewModel,
    showAddressBookOnlyNotice: isDesignRelease21SessionData(req.session.data) &&
      cameFromNotificationAddressSelection(req.query.return, addressBookBasePath) &&
      // In the transporter redesign, transporters are changed from their own list
      !(isTransporterTypeFlow(req, res) && String(req.query.return || '').startsWith('/transporter'))
  })
}

function renderDeleteAddressPage (req, res) {
  const addressId = (req.params.addressId || '').trim()
  const addressBookBasePath = getAddressBookBasePath(res)
  const returnPath = getSafeReturnPath(req.query.return, addressBookBasePath)
  const entry = findAddressBookEntry(addressId, req.session.data)

  if (!entry) {
    return res.redirect(returnPath)
  }

  const encodedAddressId = encodeURIComponent(addressId)
  const returnQuery = buildAddressBookReturnQuery(returnPath, addressBookBasePath)

  return res.render('delete-address', {
    serviceNavActive: 'address-book',
    pageName: 'Delete this address?',
    confirmText: 'This will not remove the address from existing notifications.',
    addressName: entry.name,
    summaryRows: buildDeleteAddressSummaryRows(entry),
    backLink: `${addressBookBasePath}/${encodedAddressId}${returnQuery}`,
    deleteAction: `${addressBookBasePath}/${encodedAddressId}/delete${returnQuery}`
  })
}

function updateAddressBookEntry (sessionData, addressId, manualAddress, addressType) {
  const entry = buildAddressBookEntryFromManual(manualAddress, addressType, addressId)
  const viewHref = buildAddressBookHref(sessionData, `/${addressId}`)
  const addedAddresses = sessionData.addressBookAddedAddresses || []
  const addedIndex = addedAddresses.findIndex((address) => address.id === addressId)

  if (addedIndex >= 0) {
    sessionData.addressBookAddedAddresses[addedIndex] = {
      ...entry,
      viewHref
    }

    return entry
  }

  if (!sessionData.addressBookUpdatedEntries) {
    sessionData.addressBookUpdatedEntries = {}
  }

  sessionData.addressBookUpdatedEntries[addressId] = {
    ...entry,
    viewHref
  }

  return entry
}

function deleteAddressBookEntry (sessionData, addressId) {
  if (sessionData.addressBookAddedAddresses) {
    sessionData.addressBookAddedAddresses = sessionData.addressBookAddedAddresses
      .filter((address) => address.id !== addressId)
  }

  const isStaticAddress = addressBookData.addresses.some((address) => address.id === addressId)

  if (isStaticAddress) {
    if (!sessionData.addressBookDeletedAddressIds) {
      sessionData.addressBookDeletedAddressIds = []
    }

    if (!sessionData.addressBookDeletedAddressIds.includes(addressId)) {
      sessionData.addressBookDeletedAddressIds.push(addressId)
    }

    if (sessionData.addressBookUpdatedEntries) {
      delete sessionData.addressBookUpdatedEntries[addressId]
    }
  }
}

function renderAddressBookEditPage (req, res, locals = {}) {
  const addressId = (req.params.addressId || '').trim()
  const sessionData = req.session.data
  const addressBookBasePath = getAddressBookBasePath(res)
  const viewBackLink = getSafeReturnPath(
    req.query.return,
    `${addressBookBasePath}/${addressId}`,
    addressBookBasePath
  )
  const entry = findAddressBookEntry(addressId, sessionData)

  if (!entry) {
    return res.redirect(getSafeReturnPath(req.query.return, addressBookBasePath))
  }

  const details = resolveAddressBookDetails(entry)
  const manualAddress = locals.manualAddress || details
  const returnQuery = buildAddressBookReturnQuery(viewBackLink, addressBookBasePath)

  return res.render('address-book-lookup', {
    serviceNavActive: 'address-book',
    backLink: viewBackLink,
    cancelHref: viewBackLink,
    isEditMode: true,
    pageHeading: 'Edit address and contact details',
    formAction: `${addressBookBasePath}/${encodeURIComponent(addressId)}/edit${returnQuery}`,
    selectedAddressType: entry.type,
    addressTypeItems: buildAddressBookAddressTypeSelectItems(entry.type),
    addressTypeLabel: getAddressBookAddressTypeLabel(entry.type),
    manualAddress,
    showManualAddress: true,
    hideSearch: true,
    countryItems: buildAddressBookCountryItems(manualAddress.country),
    addressUseOptions: hasJourneyUpdates(sessionData) ? getAddressBookEntryUseOptions(entry) : [],
    selectedAddressUses: getAddressBookEntryUses(entry),
    data: sessionData,
    ...locals
  })
}

function buildAddressBookSearchText (parts) {
  return parts
    .filter(Boolean)
    .join(' ')
    .toLowerCase()
}

function formatAddressBookSuccessMessage (name) {
  const trimmed = (name || '').trim()

  if (!trimmed) {
    return 'Address added to your address book.'
  }

  return `${trimmed} address added to your address book.`
}

function formatAddressBookUpdatedMessage (name) {
  const trimmed = (name || '').trim()

  if (!trimmed) {
    return 'Address updated.'
  }

  return `${trimmed.charAt(0).toUpperCase()}${trimmed.slice(1).toLowerCase()} address updated.`
}

function formatAddressBookDeletedMessage (name) {
  const trimmed = (name || '').trim()

  if (!trimmed) {
    return 'Address deleted.'
  }

  return `${trimmed.charAt(0).toUpperCase()}${trimmed.slice(1).toLowerCase()} address deleted.`
}

function buildAddressBookEntryFromManual (manualAddress, addressTypeOrTypes, existingId = null) {
  const addressTypes = (Array.isArray(addressTypeOrTypes)
    ? addressTypeOrTypes
    : [addressTypeOrTypes]
  )
    .map((value) => String(value || '').trim())
    .filter(Boolean)
  const primaryType = addressTypes[0] || ''
  const typeLabels = addressTypes.map((type) => getAddressBookAddressTypeLabel(type))
  const typeLabel = typeLabels.join(', ')
  const addressParts = [
    manualAddress.addressLine1,
    manualAddress.addressLine2,
    manualAddress.townOrCity,
    manualAddress.county,
    manualAddress.postcode
  ].filter(Boolean)
  const formattedAddress = addressParts.join(', ')

  return {
    id: existingId || `address-book-added-${Date.now()}`,
    name: manualAddress.nameOrOrganisation,
    type: primaryType,
    types: addressTypes,
    typeLabel,
    typeLabels,
    category: addressBookData.getAddressCategoryId(primaryType),
    address: formattedAddress,
    country: manualAddress.country,
    details: {
      nameOrOrganisation: manualAddress.nameOrOrganisation,
      addressLine1: manualAddress.addressLine1,
      addressLine2: manualAddress.addressLine2,
      townOrCity: manualAddress.townOrCity,
      county: manualAddress.county,
      postcode: manualAddress.postcode,
      country: manualAddress.country,
      email: manualAddress.email,
      phone: manualAddress.phone
    },
    searchText: buildAddressBookSearchText([
      manualAddress.nameOrOrganisation,
      typeLabel,
      formattedAddress,
      manualAddress.country
    ])
  }
}

// Design release 1 (as built): the other uses offered on the add address page
// for each kind of address. Only the place of origin list is confirmed from
// the build; the rest are assumed. Keep in step with the list in
// app/views/design-release-1-built/address-book-lookup.html
const AS_BUILT_OTHER_ADDRESS_USES = {
  'place-of-origin': ['consignor'],
  consignor: ['place-of-origin'],
  consignee: ['importer', 'place-of-destination'],
  importer: ['consignee', 'place-of-destination'],
  'place-of-destination': ['consignee', 'importer']
}

// Design release 1 (as built): adding an address from the address book starts
// by choosing one of these groups. Keep in step with the lists in
// app/views/design-release-1-built/address-book-add.html and address-book-lookup.html
const AS_BUILT_ADDRESS_GROUPS = {
  'origin-or-consignor': ['place-of-origin', 'consignor'],
  'destination-consignee-or-importer': ['place-of-destination', 'consignee', 'importer']
}

const CONSIGNMENT_SECTION_ADDRESS_TYPE_MAP = {
  'place-of-origin': 'place-of-origin',
  'consignor-or-exporter': 'consignor',
  consignee: 'consignee',
  importer: 'importer',
  'place-of-destination': 'place-of-destination'
}

function buildConsignmentAddressPayloadFromManual (manualAddress) {
  const townPostcode = [
    manualAddress.townOrCity,
    manualAddress.county,
    manualAddress.postcode
  ].filter(Boolean).join(', ')
  const addressLines = [
    manualAddress.addressLine1,
    manualAddress.addressLine2,
    townPostcode
  ].filter(Boolean)

  return {
    name: manualAddress.nameOrOrganisation,
    addressLines,
    country: manualAddress.country
  }
}

function syncConsignmentAddressToSection (sessionData, manualAddress, entryId, sectionId) {
  const section = getConsignmentAddressSectionById(sectionId)

  if (!section) {
    return
  }

  const addressPayload = buildConsignmentAddressPayloadFromManual(manualAddress)

  sessionData[section.sessionAddressIdKey] = entryId
  sessionData[section.sessionAddressKey] = addressPayload
}

function getConsignmentAddressSectionById (sectionId) {
  return consignmentAddressSections.find((section) => section.id === sectionId && section.selectable)
}

function setAddressBookConsignmentReturn (sessionData, sectionId) {
  const section = getConsignmentAddressSectionById(sectionId)

  if (!section) {
    return false
  }

  const suggestedAddressType = CONSIGNMENT_SECTION_ADDRESS_TYPE_MAP[section.id] || ''

  sessionData.addressBookConsignmentReturn = {
    sectionId: section.id,
    path: section.path,
    heading: section.heading,
    suggestedAddressType
  }

  if (suggestedAddressType) {
    sessionData.addressBookAddressType = suggestedAddressType
  }

  return true
}

function getAddressBookConsignmentReturn (sessionData) {
  return sessionData.addressBookConsignmentReturn || null
}

function clearAddressBookConsignmentReturn (sessionData) {
  delete sessionData.addressBookConsignmentReturn
}

function getAddressBookBackLink (sessionData, defaultLink = '/address-book', versionBasePath = '/address-book') {
  const contactReturn = getAddressBookContactReturn(sessionData)
  const consignmentReturn = getAddressBookConsignmentReturn(sessionData)

  if (contactReturn) {
    return contactReturn.path
  }

  if (consignmentReturn) {
    return consignmentReturn.path
  }

  if (hasAddressBookAddressType(sessionData) || sessionData.addressBookAddressCategory) {
    return `${versionBasePath}/add`
  }

  return defaultLink
}

function getAddressBookCancelHref (sessionData, addressBookBasePath = '/address-book') {
  const contactReturn = getAddressBookContactReturn(sessionData)
  const consignmentReturn = getAddressBookConsignmentReturn(sessionData)

  if (contactReturn) {
    return contactReturn.path
  }

  if (consignmentReturn) {
    return consignmentReturn.path
  }

  if (sessionData.addressBookAddressCategory || sessionData.addressBookAddressType) {
    return addressBookBasePath
  }

  return getDashboardBackLink(sessionData)
}

function buildConsignmentAddressFromManual (manualAddress, sectionId) {
  const townPostcode = [
    manualAddress.townOrCity,
    manualAddress.county,
    manualAddress.postcode
  ].filter(Boolean).join(', ')
  const addressLines = [
    manualAddress.addressLine1,
    manualAddress.addressLine2,
    townPostcode
  ].filter(Boolean)

  return {
    id: `consignment-added-${Date.now()}`,
    type: sectionId,
    name: manualAddress.nameOrOrganisation,
    addressLines,
    country: manualAddress.country,
    email: manualAddress.email || '',
    telephone: manualAddress.phone || ''
  }
}

function saveAddressBookEntry (sessionData, manualAddress, options = {}) {
  const addressTypes = (options.addressTypes && options.addressTypes.length)
    ? options.addressTypes
    : [options.addressType || sessionData.addressBookAddressType].filter(Boolean)
  const consignmentReturn = Object.prototype.hasOwnProperty.call(options, 'consignmentReturn')
    ? options.consignmentReturn
    : getAddressBookConsignmentReturn(sessionData)
  const contactReturn = Object.prototype.hasOwnProperty.call(options, 'contactReturn')
    ? options.contactReturn
    : getAddressBookContactReturn(sessionData)
  const addressBookPath = isDesignRelease2SessionData(sessionData)
    ? getAddressBookBasePathFromSession(sessionData)
    : '/address-book'
  const entry = buildAddressBookEntryFromManual(
    manualAddress,
    addressTypes,
    `address-book-added-${Date.now()}`
  )

  if (!sessionData.addressBookAddedAddresses) {
    sessionData.addressBookAddedAddresses = []
  }

  sessionData.addressBookAddedAddresses.unshift({
    ...entry,
    viewHref: `${addressBookPath}/${entry.id}`
  })

  if (consignmentReturn) {
    const section = getConsignmentAddressSectionById(consignmentReturn.sectionId)
    const sectionAddressType = section && CONSIGNMENT_SECTION_ADDRESS_TYPE_MAP[section.id]

    // skipConsignmentSelect saves the address without choosing it for the
    // section ("Save and return to address page" in Design release 1 (as built))
    if (section && sectionAddressType && addressTypes.includes(sectionAddressType) && !options.skipConsignmentSelect) {
      syncConsignmentAddressToSection(sessionData, manualAddress, entry.id, section.id)
    }

    clearAddressBookConsignmentReturn(sessionData)
    sessionData.consignmentAddressSuccessMessage = formatAddressBookSuccessMessage(entry.name)
  } else if (contactReturn) {
    const contactAddress = buildContactAddressFromManual(manualAddress)

    if (!sessionData.contactAddedAddresses) {
      sessionData.contactAddedAddresses = []
    }

    sessionData.contactAddedAddresses.unshift(contactAddress)
    syncContactAddressSession(sessionData, contactAddress)
    clearAddressBookContactReturn(sessionData)
    sessionData.contactAddressSuccessMessage = formatAddressBookSuccessMessage(entry.name)
  } else if (entry) {
    sessionData.addressBookSuccessMessage = formatAddressBookSuccessMessage(entry.name)
  }

  sessionData.addressBookShowManualAddress = false
  sessionData.addressBookManualAddress = null
  sessionData.addressBookPendingManualAddress = null
  sessionData.addressBookLookup = null
  sessionData.addressBookLookupAddressId = null
  sessionData.addressBookAddressType = null
  sessionData.addressBookAddressCategory = null
  sessionData.addressBookHideSearch = false
  sessionData.addressBookAddressUses = null
  sessionData.addressBookOriginUses = null

  const addressBookRedirect = entry && entry.category
    ? `${addressBookPath}?category=${encodeURIComponent(entry.category)}`
    : addressBookPath

  return {
    entry,
    redirectTo: consignmentReturn
      ? consignmentReturn.path
      : contactReturn
        ? contactReturn.path
        : addressBookRedirect
  }
}

function getAddressBookViewModel (query = {}, sessionData = {}) {
  const searchQuery = (query.search || '').trim()
  const typeFilter = (query.type || '').trim()
  const isDr2 = isDesignRelease2SessionData(sessionData)
  const requestedCategory = ADDRESS_BOOK_CATEGORY_ALIASES[query.category] || (query.category || '').trim()
  const categoryId = isDr2 && addressBookData.categories[requestedCategory]
    ? requestedCategory
    : 'origin-and-consignor'
  const category = addressBookData.categories[categoryId]
  const requestedPage = Math.max(1, Number(query.page) || 1)
  const pageSize = addressBookData.pageSize
  const normalisedSearch = searchQuery.toLowerCase()
  const addressBookBasePath = isDr2
    ? getAddressBookBasePathFromSession(sessionData)
    : '/address-book'

  let addresses = getAddressBookAddresses(sessionData)

  if (isDr2) {
    addresses = addresses.filter((address) => addressBookData.addressBelongsToCategory(address, categoryId))
  }

  if (typeFilter) {
    addresses = addresses.filter((address) => addressMatchesAddressBookTypeFilter(address, typeFilter))
  }

  if (normalisedSearch) {
    addresses = addresses.filter((address) => address.searchText.includes(normalisedSearch))
  }

  const totalCount = addresses.length
  const totalPages = Math.max(1, Math.ceil(totalCount / pageSize))
  const currentPage = Math.min(requestedPage, totalPages)
  const startIndex = (currentPage - 1) * pageSize
  const paginatedAddresses = addresses.slice(startIndex, startIndex + pageSize)
  const rangeStart = totalCount ? startIndex + 1 : 0
  const rangeEnd = totalCount ? startIndex + paginatedAddresses.length : 0
  const paginationOptions = {
    basePath: addressBookBasePath,
    category: isDr2 ? categoryId : null
  }

  const categoryTabs = isDr2
    ? Object.values(addressBookData.categories).map((item) => ({
      id: item.id,
      label: item.label,
      heading: item.heading,
      href: buildAddressBookPageHref(1, searchQuery, '', {
        basePath: addressBookBasePath,
        category: item.id
      }),
      selected: item.id === categoryId
    }))
    : null

  return {
    serviceNavActive: 'address-book',
    searchQuery,
    typeFilter,
    typeItems: buildAddressBookTypeItems(typeFilter, isDr2 ? categoryId : null),
    categoryId: isDr2 ? categoryId : null,
    categoryHeading: isDr2 ? category.heading : null,
    categoryTabs,
    addresses: paginatedAddresses,
    allAddressesJson: JSON.stringify(getAddressBookAddresses(sessionData)),
    resultsText: buildAddressBookResultsText(rangeStart, rangeEnd, totalCount),
    pagination: buildAddressBookPagination(currentPage, totalPages, searchQuery, typeFilter, paginationOptions)
  }
}

// "Address book without tabs" (experimental): Design release 2's address
// book as one list, with a column saying what kind of address each one is.
// Add ?address-book-design=combined (or =original) to the Design release 2.1
// dashboard or address book to switch. The choice is kept in a cookie, because
// the saved data is cleared whenever a notification is started or opened.
const ADDRESS_BOOK_DESIGN_COOKIE = 'address-book-design'
// 'combined' is one list of everything ("Address book without tabs").
// 'transporters-tab' is the same list with transporters in a tab of their own
// ("Address book with a transporters tab").
const ADDRESS_BOOK_EXPERIMENTAL_DESIGNS = ['combined', 'transporters-tab']
const ADDRESS_BOOK_COMBINED_PAGE_SIZE = 10

// Experimental: address types added as you use them. In the Design release 2
// journey, a new address takes its type from the page it was added on, and
// choosing an address on another type's page adds that type to it.
// ?address-types=inferred turns it on and ?address-types=original turns it off.
const ADDRESS_TYPES_DESIGN_COOKIE = 'address-types-design'

function isInferredAddressTypesDesign (req, res) {
  const inVersion = Boolean(res && res.locals && res.locals.journeyBasePath === TRANSPORTER_TYPE_FLOW_BASE)
  let on = false

  if (inVersion) {
    const choice = String((req.query && req.query['address-types']) || '').trim().toLowerCase()
    const cookieOptions = { path: TRANSPORTER_TYPE_FLOW_BASE, sameSite: 'lax' }

    if (choice === 'inferred') {
      res.cookie(ADDRESS_TYPES_DESIGN_COOKIE, 'inferred', cookieOptions)
      on = true
    } else if (choice === 'original') {
      res.clearCookie(ADDRESS_TYPES_DESIGN_COOKIE, { path: TRANSPORTER_TYPE_FLOW_BASE })
    } else {
      on = readCookie(req, ADDRESS_TYPES_DESIGN_COOKIE) === 'inferred'
    }
  }

  // getAddressBookAddresses only has the session, so the choice is noted there
  if (req.session && req.session.data) {
    req.session.data.inferredAddressTypes = on
  }

  if (res && res.locals) {
    res.locals.inferredAddressTypes = on
  }

  return on
}

function getAddressBookDesign (req, res) {
  isInferredAddressTypesDesign(req, res)

  if (!res || !res.locals || res.locals.journeyBasePath !== TRANSPORTER_TYPE_FLOW_BASE) {
    return 'original'
  }

  const choice = String((req.query && req.query['address-book-design']) || '').trim().toLowerCase()
  const cookieOptions = { path: TRANSPORTER_TYPE_FLOW_BASE, sameSite: 'lax' }

  if (ADDRESS_BOOK_EXPERIMENTAL_DESIGNS.includes(choice)) {
    res.cookie(ADDRESS_BOOK_DESIGN_COOKIE, choice, cookieOptions)
    return choice
  }

  if (choice === 'original') {
    res.clearCookie(ADDRESS_BOOK_DESIGN_COOKIE, { path: TRANSPORTER_TYPE_FLOW_BASE })
    return 'original'
  }

  const saved = readCookie(req, ADDRESS_BOOK_DESIGN_COOKIE)

  return ADDRESS_BOOK_EXPERIMENTAL_DESIGNS.includes(saved) ? saved : 'original'
}

// True for either experimental design. Both list individual types.
function isCombinedAddressBookDesign (req, res) {
  return ADDRESS_BOOK_EXPERIMENTAL_DESIGNS.includes(getAddressBookDesign(req, res))
}

// The order the individual types are listed in the filter. Any other type
// found in the data is added after these.
const ADDRESS_BOOK_COMBINED_TYPE_ORDER = [
  'Place of origin',
  'Consignor',
  'Place of destination',
  'Consignee',
  'Importer',
  'Commercial transporter',
  'Private transporter',
  'Branch'
]

// The individual types an address has: "Place of origin", "Consignor" and so
// on. A transporter is a "Commercial transporter" or a "Private transporter".
function getCombinedAddressBookTypeNames (address) {
  const categoryIds = addressBookData.getAddressCategoryIds
    ? addressBookData.getAddressCategoryIds(address)
    : [address.category].filter(Boolean)

  if (categoryIds.includes('transporter')) {
    return [`${address.typeLabel || 'Commercial'} transporter`]
  }

  // "Contact address" is not shown as a type in these versions
  return (Array.isArray(address.typeLabels) && address.typeLabels.length
    ? address.typeLabels
    : [address.typeLabel].filter(Boolean)
  ).filter((name) => name !== 'Contact address')
}

function getCombinedAddressBookViewModel (query = {}, sessionData = {}, basePath = '/address-book', design = 'combined') {
  const hasTransportersTab = design === 'transporters-tab'
  const currentTab = hasTransportersTab && query.tab === 'transporters' ? 'transporters' : 'addresses'
  const searchQuery = String(query.search || '').trim()
  const normalisedSearch = searchQuery.toLowerCase()
  const separateAddresses = getAddressBookAddresses(sessionData).map((address) => {
    const typeNames = getCombinedAddressBookTypeNames(address)
    const isTransporter = typeNames.some((name) => name.endsWith(' transporter'))

    return {
      ...address,
      typeNames,
      isTransporter,
      // Only commercial transporters have an approval number
      approvalNumberText: typeNames.includes('Commercial transporter') ? (address.approvalNumber || 'Not provided') : 'Not applicable'
    }
  // Addresses that are only a contact address are left out, as "Contact
  // address" is not a type in these versions
  }).filter((address) => address.typeNames.length)
  // The example data holds the same name and address once per use (for
  // example as a place of origin and again as a consignor). Show each as one
  // row with all of its types. "View" goes to the first of the entries.
  const mergeKey = (address) => [
    address.isTransporter ? 'transporter' : 'address',
    address.name,
    (Array.isArray(address.addressLines) && address.addressLines.length ? address.addressLines.join(',') : address.address),
    address.country
  ].map((part) => String(part || '').trim().toLowerCase()).join('|')
  const typeOrder = (name) => {
    const index = ADDRESS_BOOK_COMBINED_TYPE_ORDER.indexOf(name)

    return index === -1 ? ADDRESS_BOOK_COMBINED_TYPE_ORDER.length : index
  }
  const allAddresses = separateAddresses.reduce((merged, address) => {
    const key = mergeKey(address)
    const existing = merged.find((item) => item.mergeKey === key)

    if (!existing) {
      merged.push({ ...address, mergeKey: key, typeNames: address.typeNames.slice() })
      return merged
    }

    address.typeNames.forEach((name) => {
      if (!existing.typeNames.includes(name)) existing.typeNames.push(name)
    })
    existing.searchText = `${existing.searchText || ''} ${address.searchText || ''}`

    return merged
  }, []).map((address) => ({
    ...address,
    typeNames: address.typeNames.slice().sort((a, b) => typeOrder(a) - typeOrder(b))
  }))
  // The search covers everything. With a transporters tab, each tab then
  // shows its own share of the matches.
  const searchMatches = allAddresses.filter((address) =>
    !normalisedSearch || String(address.searchText || '').toLowerCase().includes(normalisedSearch)
  )
  const inCurrentTab = (address) => !hasTransportersTab ||
    (currentTab === 'transporters' ? address.isTransporter : !address.isTransporter)
  const typeNamesInUse = allAddresses.filter(inCurrentTab).reduce((names, address) => {
    address.typeNames.forEach((name) => {
      if (!names.includes(name)) names.push(name)
    })

    return names
  }, [])
  const typeOptions = ADDRESS_BOOK_COMBINED_TYPE_ORDER
    .filter((name) => typeNamesInUse.includes(name))
    .concat(typeNamesInUse.filter((name) => !ADDRESS_BOOK_COMBINED_TYPE_ORDER.includes(name)).sort())
  const typeFilter = typeOptions.includes(String(query.type || '')) ? String(query.type) : ''
  const hrefFor = (page, tab = currentTab, keepType = true) => {
    const params = new URLSearchParams()

    if (hasTransportersTab && tab === 'transporters') params.set('tab', 'transporters')
    if (searchQuery) params.set('search', searchQuery)
    if (typeFilter && keepType) params.set('type', typeFilter)
    if (page > 1) params.set('page', String(page))

    const queryString = params.toString()

    return `${basePath}${queryString ? `?${queryString}` : ''}`
  }
  const addresses = searchMatches
    .filter(inCurrentTab)
    .filter((address) => !typeFilter || address.typeNames.includes(typeFilter))
  const totalPages = Math.max(1, Math.ceil(addresses.length / ADDRESS_BOOK_COMBINED_PAGE_SIZE))
  const page = Math.min(Math.max(1, Number(query.page) || 1), totalPages)
  const start = (page - 1) * ADDRESS_BOOK_COMBINED_PAGE_SIZE
  const tabCount = (isTransporterTab) => searchMatches.filter((address) => address.isTransporter === isTransporterTab).length

  return {
    serviceNavActive: 'address-book',
    hasTransportersTab,
    currentTab,
    // While a search is active each tab shows how many matches it holds
    tabs: hasTransportersTab
      ? [
          { id: 'addresses', label: `Addresses${searchQuery ? ` (${tabCount(false)})` : ''}`, href: hrefFor(1, 'addresses', false), selected: currentTab === 'addresses' },
          { id: 'transporters', label: `Transporters${searchQuery ? ` (${tabCount(true)})` : ''}`, href: hrefFor(1, 'transporters', false), selected: currentTab === 'transporters' }
        ]
      : null,
    tabHeading: currentTab === 'transporters' ? 'Transporters' : 'Addresses',
    itemNoun: currentTab === 'transporters' ? 'transporter' : 'address',
    // Only transporters have an approval number, so the column is left out of
    // the Addresses tab
    showApprovalNumber: !hasTransportersTab || currentTab === 'transporters',
    searchQuery,
    searchTotal: searchMatches.length,
    hasFilters: Boolean(searchQuery || typeFilter),
    clearHref: hrefFor(1, currentTab, false).split('?')[0] + (hasTransportersTab && currentTab === 'transporters' ? '?tab=transporters' : ''),
    formAction: basePath,
    addHref: `${basePath}/add`,
    typeItems: [{ value: '', text: 'All types', selected: !typeFilter }].concat(
      typeOptions.map((name) => ({ value: name, text: name, selected: name === typeFilter }))
    ),
    addresses: addresses.slice(start, start + ADDRESS_BOOK_COMBINED_PAGE_SIZE),
    total: addresses.length,
    from: addresses.length ? start + 1 : 0,
    to: Math.min(start + ADDRESS_BOOK_COMBINED_PAGE_SIZE, addresses.length),
    pagination: totalPages > 1
      ? {
          previous: page > 1 ? { href: hrefFor(page - 1) } : null,
          next: page < totalPages ? { href: hrefFor(page + 1) } : null,
          items: Array.from({ length: totalPages }, (unused, index) => ({
            number: index + 1,
            href: hrefFor(index + 1),
            current: index + 1 === page
          }))
        }
      : null
  }
}

function renderAddressBookPage (req, res) {
  const sessionData = req.session.data
  const successMessage = sessionData.addressBookSuccessMessage || null

  if (successMessage) {
    delete sessionData.addressBookSuccessMessage
  }

  const addressBookDesign = getAddressBookDesign(req, res)

  if (addressBookDesign !== 'original') {
    return res.render('address-book-combined', {
      ...getCombinedAddressBookViewModel(req.query, sessionData, getAddressBookBasePath(res), addressBookDesign),
      successMessage
    })
  }

  return res.render('address-book', {
    ...getAddressBookViewModel(req.query, sessionData),
    successMessage
  })
}

const addressBookAddressTypeValues = addressBookAddressTypes
  .filter((item) => !item.divider)
  .map((item) => item.value)

const addressBookAddCategoryValues = addressBookAddCategories.map((item) => item.value)

const ADDRESS_BOOK_CATEGORY_ALIASES = {
  'origin-and-sender': 'origin-and-consignor',
  'destination-and-receiver': 'destination-consignee-importer'
}

const addressBookUsageOptionsByCategory = {
  'origin-and-consignor': addressBookOriginUses,
  'destination-consignee-importer': addressBookDestinationUses,
  branch: addressBookBranchUses
}

function getAddressBookBasePath (res) {
  if (res.locals.isDesignRelease2Version && res.locals.journeyBasePath) {
    return `${res.locals.journeyBasePath}/address-book`
  }

  return '/address-book'
}

function getAddressBookAddCategory (value) {
  return addressBookAddCategories.find((item) => item.value === value) || null
}

function getAddressBookAddCategoryOptions (isDesignRelease21) {
  if (!isDesignRelease21) {
    return addressBookAddCategories
  }

  return addressBookAddCategories.map((item) => ({
    ...item,
    text: item.textDesignRelease21 || item.text
  }))
}

// The updated versions show what an address book entry can be used for, and let the
// user change it when its category has more than one use (for example an
// origin address can be a place of origin, a consignor, or both).
const ADDRESS_BOOK_USE_ALIASES = {
  'consignor-or-exporter': 'consignor',
  exporter: 'consignor'
}

function getAddressBookEntryUses (entry) {
  const uses = []

  ;(entry.types && entry.types.length ? entry.types : [entry.type]).forEach((type) => {
    const use = ADDRESS_BOOK_USE_ALIASES[type] || type

    if (use && !uses.includes(use)) {
      uses.push(use)
    }
  })

  return uses
}

function getAddressBookEntryUseOptions (entry) {
  const options = getAddressBookUsageOptions(entry.category)

  return options.length > 1 ? options : []
}

function getAddressBookEntryUseLabels (entry) {
  return getAddressBookEntryUses(entry).map((use) => getAddressBookAddressTypeLabel(use))
}

function getAddressBookUsageOptions (category) {
  return addressBookUsageOptionsByCategory[category] || []
}

function isAddressBookUsageCategory (category) {
  return Boolean(addressBookUsageOptionsByCategory[category])
}

function parseAddressBookUses (rawValue, category) {
  const allowedValues = new Set(
    getAddressBookUsageOptions(category).map((item) => item.value)
  )
  const values = Array.isArray(rawValue)
    ? rawValue
    : (rawValue ? [rawValue] : [])

  return values
    .map((value) => String(value || '').trim())
    .filter((value) => allowedValues.has(value))
}

function addressBookCategoryUsesLookup (category) {
  return category === 'destination-consignee-importer' || category === 'branch'
}

function getAddressBookAddressUseGroupsForCategory (category) {
  const options = getAddressBookUsageOptions(category)

  if (!options.length) {
    return []
  }

  return [{
    id: category,
    options
  }]
}

function buildEmptyAddressBookManualAddress (showAddressLookup) {
  return {
    nameOrOrganisation: '',
    addressLine1: '',
    addressLine2: '',
    townOrCity: '',
    county: '',
    postcode: '',
    country: showAddressLookup ? 'United Kingdom' : '',
    email: '',
    phone: ''
  }
}

function renderAddressBookAddDetailsPage (req, res, locals = {}) {
  const sessionData = req.session.data
  const category = sessionData.addressBookAddressCategory
  const addressBookBasePath = getAddressBookBasePath(res)
  const showAddressLookup = addressBookCategoryUsesLookup(category)
  // "Enter address manually" and "Change" (postcode) start from an empty address
  const startBlank = showAddressLookup && !locals.manualAddress &&
    (isManualAddressRequest(req) || req.query.change === '1')
  const manualAddress = locals.manualAddress ||
    (startBlank ? null : getAddressBookManualAddress(sessionData)) ||
    buildEmptyAddressBookManualAddress(showAddressLookup)
  const showManualAddress = locals.showManualAddress != null
    ? locals.showManualAddress
    : Boolean(
      showAddressLookup && (
        manualAddress.addressLine1 ||
        locals.selectedLookupAddressId ||
        (!startBlank && sessionData.addressBookLookupAddressId)
      )
    )
  const lookupStep = getAddAddressLookupStep(req, showAddressLookup, showManualAddress, locals)

  const selectedLookupAddressId = locals.selectedLookupAddressId != null
    ? locals.selectedLookupAddressId
    : sessionData.addressBookLookupAddressId || ''

  return res.render('consignment-add-address', {
    isAddressBookAdd: true,
    serviceNavActive: 'address-book',
    backLink: showAddressLookup ? `${addressBookBasePath}/add/find-address` : `${addressBookBasePath}/add`,
    lookupStep,
    lookupPostcode: '',
    lookupResultItems: [],
    cancelHref: addressBookBasePath,
    formAction: `${addressBookBasePath}/add/lookup`,
    showAddressLookup,
    showManualAddress,
    manualAddress,
    countryItems: showAddressLookup
      ? [{
        value: 'United Kingdom',
        text: 'United Kingdom',
        selected: true
      }]
      : [
        {
          value: '',
          text: 'Select one',
          selected: !manualAddress.country
        },
        ...buildAddressBookCountryItems(manualAddress.country)
      ],
    lookupAddressesJson: JSON.stringify(getUkLookupAddressesFor(selectedLookupAddressId)),
    addressLookup: locals.addressLookup != null
      ? locals.addressLookup
      : sessionData.addressBookLookup || '',
    selectedLookupAddressId: startBlank ? '' : selectedLookupAddressId,
    addressUseGroups: getAddressBookAddressUseGroupsForCategory(category),
    selectedAddressUses: locals.selectedAddressUses != null
      ? locals.selectedAddressUses
      : (sessionData.addressBookAddressUses || []),
    data: sessionData,
    ...locals,
    lookupStep,
    showManualAddress: showAddressLookup ? lookupStep === 'details' : showManualAddress
  })
}

function handleAddressBookAddDetailsPost (req, res) {
  const sessionData = req.session.data
  const category = sessionData.addressBookAddressCategory
  const addressBookBasePath = getAddressBookBasePath(res)
  const showAddressLookup = addressBookCategoryUsesLookup(category)
  const addressBookLookupAddressId = (req.body.addressBookLookupAddressId || '').trim()
  const lookupManualAddress = getAddressDetailsFromLookup(addressBookLookupAddressId)
  const manualAddress = mergeManualAddressFromLookupAndBody(
    lookupManualAddress,
    req.body,
    showAddressLookup ? { country: 'United Kingdom' } : {}
  )
  const selectedAddressUses = parseAddressBookUses(req.body.addressUses, category)
  const firstUseOption = getAddressBookUsageOptions(category)[0]
  const postcodeLookupLocals = getAddAddressPostcodeLookupLocals(req, showAddressLookup)

  if (postcodeLookupLocals) {
    return renderAddressBookAddDetailsPage(req, res, postcodeLookupLocals)
  }

  const addressValidation = validateAddressBookManualAddress(manualAddress)
  const renderWithErrors = (extraLocals = {}) => renderAddressBookAddDetailsPage(req, res, {
    manualAddress: addressValidation.value,
    selectedAddressUses,
    showManualAddress: showAddressLookup
      ? Boolean(
        manualAddress.addressLine1 ||
        req.body.manualAddressEntry ||
        addressBookLookupAddressId
      )
      : undefined,
    addressLookup: (req.body.addressLookup || '').trim(),
    selectedLookupAddressId: addressBookLookupAddressId,
    ...extraLocals
  })

  if (addressValidation.errorList.length) {
    req.session.data.errorList = addressValidation.errorList
    req.session.data.errors = addressValidation.errors

    return renderWithErrors()
  }

  if (!selectedAddressUses.length) {
    req.session.data.errorList = [{
      text: 'Select what this address can be used for',
      href: firstUseOption ? `#address-use-${firstUseOption.value}` : '#address-uses-error'
    }]
    req.session.data.errors = {
      addressUses: {
        text: 'Select what this address can be used for'
      }
    }

    return renderWithErrors()
  }

  req.session.data.errorList = null
  req.session.data.errors = null

  const { redirectTo } = saveAddressBookEntry(sessionData, addressValidation.value, {
    addressTypes: selectedAddressUses
  })

  return res.redirect(redirectTo || addressBookBasePath)
}

function renderAddressBookAddUsagePage (req, res, locals = {}) {
  const sessionData = req.session.data
  const addressBookBasePath = getAddressBookBasePath(res)
  const category = sessionData.addressBookAddressCategory
  const addressUseOptions = getAddressBookUsageOptions(category)

  return res.render('address-book-add-usage', {
    serviceNavActive: 'address-book',
    backLink: `${addressBookBasePath}/add/lookup`,
    formAction: `${addressBookBasePath}/add/usage`,
    addressUseOptions,
    selectedAddressUses: locals.selectedAddressUses != null
      ? locals.selectedAddressUses
      : (sessionData.addressBookAddressUses || sessionData.addressBookOriginUses || []),
    data: sessionData,
    ...locals
  })
}

// "Address book without tabs" (experimental): the individual types offered on
// "Choose an address type". Each one maps to the group the rest of the add
// address journey works with, and to the use that is ticked for the user.
const ADDRESS_BOOK_COMBINED_ADD_TYPES = [
  { value: 'place-of-origin', text: 'Place of origin', category: 'origin-and-consignor', addressType: 'place-of-origin' },
  { value: 'consignor', text: 'Consignor', category: 'origin-and-consignor', addressType: 'consignor' },
  { value: 'place-of-destination', text: 'Place of destination', category: 'destination-consignee-importer', addressType: 'place-of-destination' },
  { value: 'consignee', text: 'Consignee', category: 'destination-consignee-importer', addressType: 'consignee' },
  { value: 'importer', text: 'Importer', category: 'destination-consignee-importer', addressType: 'importer' },
  { value: 'commercial-transporter', text: 'Commercial transporter', category: 'transporter', transporterType: 'commercial' },
  { value: 'private-transporter', text: 'Private transporter', category: 'transporter', transporterType: 'private' },
  { value: 'branch-address', text: 'Branch', category: 'branch', addressType: 'branch-address' }
]

function renderAddressBookAddPage (req, res, locals = {}) {
  const sessionData = req.session.data
  const isDr2 = Boolean(res.locals.isDesignRelease2Version)
  const isDr21 = Boolean(res.locals.isDesignRelease21Version)
  const addressBookBasePath = getAddressBookBasePath(res)

  return res.render('address-book-add', {
    serviceNavActive: 'address-book',
    backLink: addressBookBasePath,
    formAction: `${addressBookBasePath}/add`,
    pageHeading: isDr2 ? 'Choose an address type' : 'What is the new address for?',
    // "Address book without tabs" offers each type on its own, not in groups
    addressTypeOptions: isCombinedAddressBookDesign(req, res)
      ? ADDRESS_BOOK_COMBINED_ADD_TYPES
      : (isDr2
        ? getAddressBookAddCategoryOptions(isDr21)
        : addressBookAddressTypes),
    selectedAddressType: locals.selectedAddressType != null
      ? locals.selectedAddressType
      : (isDr2
        ? sessionData.addressBookAddressCategory || ''
        : sessionData.addressBookAddressType || ''),
    data: sessionData,
    ...locals
  })
}

function validateAddressBookAddressType (addressType) {
  return {
    errors: {},
    errorList: [],
    value: (addressType || '').trim()
  }
}

function getAddressBookAddressTypeLabel (addressType) {
  const usageLabel = [...addressBookOriginUses, ...addressBookDestinationUses, ...addressBookBranchUses]
    .find((item) => item.value === addressType)

  if (usageLabel) {
    return usageLabel.text
  }

  if (addressBookData.typeLabels[addressType]) {
    return addressBookData.typeLabels[addressType]
  }

  const match = addressBookAddressTypes.find((item) => item.value === addressType)

  return match ? match.text : addressType
}

function hasAddressBookAddressType (sessionData) {
  return addressBookAddressTypeValues.includes(sessionData.addressBookAddressType)
}

function redirectIfNoAddressBookAddressType (req, res) {
  const sessionData = req.session.data

  if (getAddressBookConsignmentReturn(sessionData) ||
    getAddressBookContactReturn(sessionData) ||
    hasAddressBookAddressType(sessionData)) {
    return false
  }

  res.redirect(`${getAddressBookBasePath(res)}/add`)
  return true
}

function renderAddressBookLookupPage (req, res, locals = {}) {
  const sessionData = req.session.data
  const addressBookBasePath = getAddressBookBasePath(res)
  const consignmentReturn = getAddressBookConsignmentReturn(sessionData)
  const selectedAddressType = locals.selectedAddressType != null
    ? locals.selectedAddressType
    : sessionData.addressBookAddressType || consignmentReturn?.suggestedAddressType || ''
  const manualAddress = locals.manualAddress || getAddressBookManualAddress(sessionData)
  const hideSearch = locals.hideSearch != null
    ? locals.hideSearch
    : Boolean(sessionData.addressBookHideSearch)
  const showManualAddress = locals.showManualAddress != null
    ? locals.showManualAddress
    : Boolean(
      hideSearch ||
      sessionData.addressBookShowManualAddress ||
      sessionData.addressBookLookupAddressId
    )
  const cancelHref = getAddressBookCancelHref(sessionData, addressBookBasePath)

  return res.render('address-book-lookup', {
    serviceNavActive: 'address-book',
    backLink: getAddressBookBackLink(sessionData, addressBookBasePath, addressBookBasePath),
    cancelHref,
    cancelButtonText: cancelHref === addressBookBasePath
      ? 'Cancel and return to address book'
      : 'Cancel and return to dashboard',
    isEditMode: false,
    pageHeading: 'Add address details',
    formAction: `${addressBookBasePath}/add/lookup`,
    consignmentReturn,
    selectedAddressType,
    addressTypeItems: buildAddressBookAddressTypeSelectItems(selectedAddressType),
    addressTypeLabel: getAddressBookAddressTypeLabel(selectedAddressType),
    addressLookup: locals.addressLookup != null
      ? locals.addressLookup
      : sessionData.addressBookLookup || '',
    selectedLookupAddressId: locals.selectedLookupAddressId != null
      ? locals.selectedLookupAddressId
      : sessionData.addressBookLookupAddressId || '',
    lookupAddressesJson: JSON.stringify(addressBookLookupAddresses.addresses),
    manualAddress,
    showManualAddress,
    hideSearch,
    countryItems: buildAddressBookCountryItems(manualAddress.country),
    data: sessionData,
    ...locals
  })
}

function buildInternalMarketPurposeSelectItems (selectedValue) {
  return internalMarketPurposes.map((purpose) => ({
    value: purpose.value,
    text: purpose.text,
    hint: purpose.hint
      ? {
          text: purpose.hint
        }
      : null,
    checked: selectedValue === purpose.value
  }))
}

function buildInternalMarketPurposeItems (purposes, selectedValue) {
  return purposes.map((purpose) => ({
      value: purpose.value,
      text: purpose.text,
      hint: purpose.hint
        ? {
            text: purpose.hint
          }
        : null,
      checked: selectedValue === purpose.value
    }))
}

function buildDestinationCountryItems (selectedValue) {
  return [
    {
      value: '',
      text: 'Select one',
      selected: !selectedValue
    },
    ...countryOptions.map((country) => ({
      value: country.value,
      text: country.label,
      selected: selectedValue === country.value
    }))
  ]
}

function buildAddressBookCountryItems (selectedValue) {
  const options = [
    { value: 'United Kingdom', label: 'United Kingdom' },
    ...countryOptions
  ].sort((left, right) => left.label.localeCompare(right.label))

  return options.map((country) => ({
    value: country.value,
    text: country.label,
    selected: selectedValue === country.value
  }))
}

function getManualAddressFromLookup (addressId) {
  if (!addressId) {
    return null
  }

  const lookupAddress = addressBookLookupAddresses.getAddressById(addressId) ||
    getPostcodeLookupAddressById(addressId)

  return lookupAddress ? lookupAddress.manual : null
}

function getAddressDetailsFromLookup (addressId) {
  const manual = getManualAddressFromLookup(addressId)

  if (!manual) {
    return null
  }

  return {
    nameOrOrganisation: manual.nameOrOrganisation,
    addressLine1: manual.addressLine1,
    addressLine2: manual.addressLine2,
    townOrCity: manual.townOrCity,
    county: manual.county,
    postcode: manual.postcode,
    country: manual.country
  }
}

function getAddressBookManualAddress (sessionData) {
  const fromLookup = getAddressDetailsFromLookup(sessionData.addressBookLookupAddressId)

  return {
    nameOrOrganisation: '',
    addressLine1: '',
    addressLine2: '',
    townOrCity: '',
    county: '',
    postcode: '',
    country: 'United Kingdom',
    email: '',
    phone: '',
    ...(fromLookup || {}),
    ...(sessionData.addressBookManualAddress || {})
  }
}

function parseAddressBookManualAddressBody (body) {
  return {
    nameOrOrganisation: (body.addressBookManualName || '').trim(),
    addressLine1: (body.addressBookManualAddressLine1 || '').trim(),
    addressLine2: (body.addressBookManualAddressLine2 || '').trim(),
    townOrCity: (body.addressBookManualTownOrCity || '').trim(),
    county: (body.addressBookManualCounty || '').trim(),
    postcode: (body.addressBookManualPostcode || '').trim(),
    country: (body.addressBookManualCountry || '').trim(),
    email: (body.addressBookManualEmail || '').trim(),
    phone: (body.addressBookManualPhone || '').trim()
  }
}

function validateAddressBookManualAddress (manualAddress) {
  const errors = {}
  const errorList = []

  const addError = (field, message, href) => {
    errors[field] = { text: message }
    errorList.push({ text: message, href })
  }

  if (!manualAddress.nameOrOrganisation) {
    addError('addressBookManualName', 'Enter a name or organisation name', '#address-book-manual-name')
  }

  if (!manualAddress.addressLine1) {
    addError('addressBookManualAddressLine1', 'Enter address line 1', '#address-book-manual-address-line-1')
  }

  if (!manualAddress.townOrCity) {
    addError('addressBookManualTownOrCity', 'Enter a town or city', '#address-book-manual-town-or-city')
  }

  if (!manualAddress.postcode) {
    addError('addressBookManualPostcode', 'Enter a postcode or Zip code', '#address-book-manual-postcode')
  }

  if (!manualAddress.country) {
    addError('addressBookManualCountry', 'Select a country', '#address-book-manual-country')
  }

  if (!manualAddress.email) {
    addError('addressBookManualEmail', 'Enter an email address', '#address-book-manual-email')
  }

  if (!manualAddress.phone) {
    addError('addressBookManualPhone', 'Enter a phone number', '#address-book-manual-phone')
  }

  return { errors, errorList, value: manualAddress }
}

function buildExitBorderControlPostItems (selectedValue) {
  return [
    {
      value: '',
      text: 'Select one',
      selected: !selectedValue
    },
    ...exitBorderControlPosts.map((post) => ({
      value: post,
      text: post,
      selected: selectedValue === post
    }))
  ]
}

function buildImportReasonItems (
  reasons,
  selectedValue,
  internalMarketConditionalHtml,
  transhipmentConditionalHtml,
  transitConditionalHtml,
  temporaryAdmissionHorsesConditionalHtml
) {
  return reasons.map((reason) => {
    const item = {
      value: reason.value,
      text: reason.text,
      hint: {
        text: reason.hint
      },
      checked: selectedValue === reason.value
    }

    if (reason.value === 'Internal market' && internalMarketConditionalHtml) {
      item.conditional = {
        html: internalMarketConditionalHtml
      }
    }

    if (reason.value === 'Transhipment or onward travel' && transhipmentConditionalHtml) {
      item.conditional = {
        html: transhipmentConditionalHtml
      }
    }

    if (reason.value === 'Transit' && transitConditionalHtml) {
      item.conditional = {
        html: transitConditionalHtml
      }
    }

    if (reason.value === 'Temporary admission horses' && temporaryAdmissionHorsesConditionalHtml) {
      item.conditional = {
        html: temporaryAdmissionHorsesConditionalHtml
      }
    }

    return item
  })
}

function getOriginBackLink (sessionData = {}) {
  if (isCreatingTemplateJourney(sessionData)) {
    return '/templates/create'
  }

  if (isDesignRelease21SessionData(sessionData) && sessionData.startedFromCategoryDashboard) {
    return getDashboardListPath(sessionData, getNotificationType(sessionData))
  }

  if (isDesignRelease21SessionData(sessionData)) {
    return '/notification-type'
  }

  return '/'
}

function renderNotificationTypePage (req, res, locals = {}) {
  const sessionData = req.session.data
  const isCreatingTemplate = isCreatingTemplateJourney(sessionData)

  return res.render('notification-type', {
    backLink: isCreatingTemplate ? '/templates' : '/',
    serviceNavActive: isCreatingTemplate ? 'templates' : 'dashboard',
    notificationTypeItems: buildNotificationTypeItems(getNotificationType(sessionData)),
    data: sessionData,
    ...locals
  })
}

function startNotificationJourney (sessionData, notificationType) {
  sessionData.notificationType = notificationType
  sessionData.notificationStatus = 'Draft'
  delete sessionData.isCreatingTemplate

  if (isDesignRelease2SessionData(sessionData)) {
    sessionData.notificationReference = generateDesignReleaseNotificationReference(sessionData)
  }

  persistDraftNotification(sessionData)
}

function renderOriginPage (req, res, locals = {}) {
  const sessionData = req.session.data
  const internalReference = sessionData.internalReference
  const displayReference = internalReference && internalReference.trim() ? internalReference.trim() : ''
  const countryOfOrigin = sessionData.countryOfOrigin
  const fromHub = isFromHub(req)
  const fromTemplateReview = isFromTemplateReview(req) || isEditingTemplateFromReview(sessionData)

  return res.render('origin-of-the-import', {
    backLink: getJourneyBackLink(req, getOriginBackLink(sessionData)),
    fromHub,
    fromTemplateReview,
    notificationReference: sessionData.notificationReference || PROTOTYPE_NOTIFICATION_REFERENCE,
    countriesJson: JSON.stringify(countryOptions),
    countryPrefixesJson: JSON.stringify(countryRegionPrefixes),
    regionOfOriginCodePrefix: getCountryRegionPrefix(countryOfOrigin),
    regionOfOriginCodeSuffix: getRegionOfOriginCodeSuffix(sessionData),
    internalReference: displayReference,
    data: sessionData,
    ...locals
  })
}

function getCommoditySearchHint (sessionData) {
  if (isDesignRelease21SessionData(sessionData) && getNotificationType(sessionData) === 'germinal-products') {
    return 'You can search for semen, ova or embryos, or by common name (for example, cattle), Latin name (Bos taurus) or commodity code (05119985).'
  }

  return 'You can search by common name (for example, cattle), commodity code (0102), or Latin name (Bos taurus).'
}

function renderWhatAreYouImportingPage (req, res, locals = {}) {
  const sessionData = req.session.data
  const fromHub = isFromHub(req)
  const fromTemplateReview = isFromTemplateReview(req) || isEditingTemplateFromReview(sessionData)

  return res.render('what-are-you-importing', {
    backLink: getJourneyBackLink(req, '/origin-of-the-import'),
    fromHub,
    fromTemplateReview,
    notificationReference: sessionData.notificationReference || PROTOTYPE_NOTIFICATION_REFERENCE,
    commoditiesSearchJson: JSON.stringify(getCommoditySearchData(getSearchCommodities(sessionData))),
    commonNamesUrl: getSearchCommonNamesUrl(sessionData),
    commoditySelectionsJson: JSON.stringify(getInitialCommoditySelections(sessionData)),
    commoditySearchHint: getCommoditySearchHint(sessionData),
    data: sessionData,
    ...locals
  })
}

function renderConsignmentDetailsPage (req, res, locals = {}) {
  const sessionData = req.session.data
  const fromHub = isFromHub(req)
  const fromTemplateReview = isFromTemplateReview(req) || isEditingTemplateFromReview(sessionData)
  const showTemperatureQuestion = showsGerminalTemperatureQuestion(sessionData)
  const selectedStorageTemperature = Object.prototype.hasOwnProperty.call(locals, 'selectedStorageTemperature')
    ? locals.selectedStorageTemperature
    : sessionData.storageTemperature

  return res.render('consignment-details', {
    backLink: getJourneyBackLink(req, '/what-are-you-importing'),
    fromHub,
    fromTemplateReview,
    notificationReference: sessionData.notificationReference || PROTOTYPE_NOTIFICATION_REFERENCE,
    selectedCommodityRows: getSelectedCommodityRows(sessionData),
    commodityGroups: getConsignmentCommodityGroups(sessionData),
    showTemperatureQuestion,
    temperatureItems: showTemperatureQuestion
      ? buildRadioItems(germinalTemperatureOptions, selectedStorageTemperature)
      : [],
    data: sessionData,
    ...locals
  })
}

function renderConsignmentGrossWeightPage (req, res, locals = {}) {
  const sessionData = req.session.data
  const fromHub = isFromHub(req)
  const fromReview = isFromReview(req)
  const fromTemplateReview = isFromTemplateReview(req) || isEditingTemplateFromReview(sessionData)
  const grossWeight = Object.prototype.hasOwnProperty.call(locals, 'grossWeight')
    ? locals.grossWeight
    : getGrossWeightValue(sessionData)

  return res.render('consignment-gross-weight', {
    backLink: getJourneyBackLink(req, getGrossWeightPageBackLink()),
    fromHub,
    fromReview,
    fromTemplateReview,
    notificationReference: sessionData.notificationReference || PROTOTYPE_NOTIFICATION_REFERENCE,
    grossWeight,
    data: sessionData,
    ...locals
  })
}

function renderAdditionalAnimalDetailsPage (req, res, locals = {}) {
  const sessionData = req.session.data
  const config = getAdditionalAnimalDetailsConfig(sessionData)
  const fromHub = isFromHub(req)
  const fromTemplateReview = isFromTemplateReview(req) || isEditingTemplateFromReview(sessionData)

  return res.render('additional-animal-details', {
    backLink: getJourneyBackLink(req, getAdditionalAnimalDetailsBackLink(sessionData)),
    fromHub,
    fromTemplateReview,
    notificationReference: sessionData.notificationReference || PROTOTYPE_NOTIFICATION_REFERENCE,
    showCertificationPurposeQuestion: config.showCertificationPurposeQuestion,
    showUnweanedQuestion: config.showUnweanedQuestion,
    certificationPurposeItems: buildRadioItems(
      config.certificationPurposeOptions,
      sessionData.certificationPurpose
    ),
    unweanedItems: buildRadioItems(
      config.unweanedOptions,
      sessionData.unweanedAnimals
    ),
    data: sessionData,
    ...locals
  })
}

function renderAnimalIdentificationDetailsPage (req, res, locals = {}) {
  const sessionData = req.session.data

  if (!hasAnimalIdentifiersRequired(sessionData)) {
    return res.redirect(getNextJourneyPath('/consignment-details', sessionData))
  }

  const commodityGroups = buildAnimalIdentificationCommodityGroups(sessionData, locals)
  const selectedCommodityRows = getSelectedCommodityRows(sessionData)
  const hasGerminalProducts = selectedCommodityRows.some((row) => row.isGerminalProduct)
  const hasLiveAnimals = selectedCommodityRows.some((row) => !row.isGerminalProduct)
  const isGerminalIdentification = hasGerminalProducts && !hasLiveAnimals
  const quantityColumnLabel = isGerminalIdentification
    ? GERMINAL_QUANTITY_LABEL
    : 'Number of animals'
  const fromHub = isFromHub(req)
  const fromTemplateReview = isFromTemplateReview(req) || isEditingTemplateFromReview(sessionData)

  return res.render('animal-identification-details', {
    backLink: getJourneyBackLink(req, getAnimalIdentificationBackLink(sessionData)),
    fromHub,
    fromTemplateReview,
    notificationReference: sessionData.notificationReference || PROTOTYPE_NOTIFICATION_REFERENCE,
    selectedCommodityRows,
    quantityColumnLabel,
    pageCaption: isGerminalIdentification ? 'Description of the goods' : 'About the consignment',
    identificationInsetText: 'You must add all identification details before the consignment arrives at the port of entry.',
    commodityGroups,
    data: sessionData,
    ...locals
  })
}

function renderReasonForImportPage (req, res, locals = {}) {
  const sessionData = req.session.data
  const selectedImportReason = Object.prototype.hasOwnProperty.call(locals, 'selectedImportReason')
    ? locals.selectedImportReason
    : sessionData.importReason
  const selectedInternalMarketPurpose = Object.prototype.hasOwnProperty.call(locals, 'selectedInternalMarketPurpose')
    ? locals.selectedInternalMarketPurpose
    : sessionData.internalMarketPurpose
  const selectedTranshipmentDestinationCountry = Object.prototype.hasOwnProperty.call(locals, 'selectedTranshipmentDestinationCountry')
    ? locals.selectedTranshipmentDestinationCountry
    : sessionData.transhipmentDestinationCountry
  const selectedTransitExitBorderControlPost = Object.prototype.hasOwnProperty.call(locals, 'selectedTransitExitBorderControlPost')
    ? locals.selectedTransitExitBorderControlPost
    : sessionData.transitExitBorderControlPost
  const selectedTransitDestinationCountry = Object.prototype.hasOwnProperty.call(locals, 'selectedTransitDestinationCountry')
    ? locals.selectedTransitDestinationCountry
    : sessionData.transitDestinationCountry
  const selectedTemporaryAdmissionExitDate = Object.prototype.hasOwnProperty.call(locals, 'selectedTemporaryAdmissionExitDate')
    ? locals.selectedTemporaryAdmissionExitDate
    : sessionData.temporaryAdmissionExitDate
  const selectedTemporaryAdmissionPortOfExit = Object.prototype.hasOwnProperty.call(locals, 'selectedTemporaryAdmissionPortOfExit')
    ? locals.selectedTemporaryAdmissionPortOfExit
    : sessionData.temporaryAdmissionPortOfExit

  return res.app.render('heroku/partials/internal-market-purpose-select', {
    data: sessionData,
    internalMarketPurposeItems: buildInternalMarketPurposeItems(
      getInternalMarketPurposesForSession(sessionData),
      selectedInternalMarketPurpose
    )
  }, (err, internalMarketConditionalHtml) => {
    if (err) {
      throw err
    }

    return res.app.render('heroku/partials/transhipment-destination-country-select', {
      data: sessionData,
      destinationCountryItems: buildDestinationCountryItems(selectedTranshipmentDestinationCountry)
    }, (selectErr, transhipmentConditionalHtml) => {
      if (selectErr) {
        throw selectErr
      }

      return res.app.render('heroku/partials/transit-options-select', {
        data: sessionData,
        exitBorderControlPostItems: buildExitBorderControlPostItems(selectedTransitExitBorderControlPost),
        destinationCountryItems: buildDestinationCountryItems(selectedTransitDestinationCountry)
      }, (transitErr, transitConditionalHtml) => {
        if (transitErr) {
          throw transitErr
        }

        return res.app.render('heroku/partials/temporary-admission-horses-select', {
          data: {
            ...sessionData,
            temporaryAdmissionExitDate: selectedTemporaryAdmissionExitDate,
            temporaryAdmissionPortOfExit: selectedTemporaryAdmissionPortOfExit
          },
          exitBorderControlPostItems: buildExitBorderControlPostItems(selectedTemporaryAdmissionPortOfExit)
        }, (temporaryAdmissionErr, temporaryAdmissionHorsesConditionalHtml) => {
          if (temporaryAdmissionErr) {
            throw temporaryAdmissionErr
          }

          return res.render('reason-for-import', {
            backLink: getJourneyBackLink(req, '/what-are-you-importing'),
            fromHub: isFromHub(req),
            fromTemplateReview: isFromTemplateReview(req) || isEditingTemplateFromReview(sessionData),
            notificationReference: sessionData.notificationReference || PROTOTYPE_NOTIFICATION_REFERENCE,
            data: sessionData,
            importReasonItems: buildImportReasonItems(
              getImportReasonsForSession(sessionData),
              selectedImportReason,
              internalMarketConditionalHtml,
              transhipmentConditionalHtml,
              transitConditionalHtml,
              temporaryAdmissionHorsesConditionalHtml
            ),
            ...locals
          })
        })
      })
    })
  })
}

const sharedDocumentTypeOptions = [
  { value: 'veterinary-health-certificate', text: 'Veterinary health certificate' },
  { value: 'air-waybill', text: 'Air waybill' },
  { value: 'import-permit', text: 'Import permit' },
  { value: 'letter-of-authority-directive-2008-61-ec', text: 'Letter of authority (Directive 2008/61/EC)' },
  { value: 'commercial-invoice', text: 'Commercial invoice' },
  { value: 'sea-waybill', text: 'Sea waybill' },
  { value: 'rail-waybill', text: 'Rail waybill' },
  { value: 'bill-of-lading', text: 'Bill of lading' },
  { value: 'catch-certificate', text: 'Catch certificate' },
  { value: 'laboratory-sampling-results-for-aflatoxin-reg-2019-1793', text: 'Laboratory sampling results for aflatoxin (Reg 2019/1793)' },
  { value: 'journey-log', text: 'Journey log' },
  { value: 'other', text: 'Other' }
]

const designReleaseDocumentTypeOptions = [
  { value: 'itahc', text: 'Intra Trade Animal Health Certificate (ITAHC)' },
  ...sharedDocumentTypeOptions
]

const testingDocumentTypeOptions = [
  { value: 'health-certificate', text: 'Health certificate' },
  ...sharedDocumentTypeOptions
]

const MAX_UPLOADED_DOCUMENTS = 15
const VIRUS_CHECK_DELAY_MS = 2500

function getDocumentTypeOptions (sessionData) {
  return isTestingSessionData(sessionData) || usesHealthCertificateWording(sessionData)
    ? testingDocumentTypeOptions
    : designReleaseDocumentTypeOptions
}

function getDocumentTypeValues (sessionData) {
  return getDocumentTypeOptions(sessionData).map((option) => option.value)
}

function getDocumentTypeLabel (documentType, sessionData) {
  if (documentType === 'itahc') {
    return isTestingSessionData(sessionData) || usesHealthCertificateWording(sessionData)
      ? 'Health certificate'
      : 'Intra Trade Animal Health Certificate (ITAHC)'
  }

  if (documentType === 'health-certificate') {
    return 'Health certificate'
  }

  const match = getDocumentTypeOptions(sessionData).find((option) => option.value === documentType) ||
    sharedDocumentTypeOptions.find((option) => option.value === documentType)

  return match ? match.text : documentType
}

function getUploadedDocumentTypeLabel (document, sessionData) {
  if (usesHealthCertificateWording(sessionData) && document.documentType === 'itahc') {
    return getDocumentTypeLabel(document.documentType, sessionData)
  }

  return document.documentTypeLabel || getDocumentTypeLabel(document.documentType, sessionData)
}

function buildDocumentTypeItems (selectedValue, sessionData) {
  return [
    {
      value: '',
      text: 'Select one',
      selected: !selectedValue
    },
    ...getDocumentTypeOptions(sessionData).map((option) => ({
      ...option,
      selected: selectedValue === option.value
    }))
  ]
}

function ensureUploadedDocuments (sessionData) {
  if (!Array.isArray(sessionData.uploadedDocuments)) {
    sessionData.uploadedDocuments = []
  }

  // Draft notifications opened from the dashboard come with documents that
  // have no id, which broke their Remove links. Give each one an id.
  sessionData.uploadedDocuments.forEach((document, index) => {
    if (document && !document.id) {
      document.id = `saved-document-${index + 1}`
    }
  })

  return sessionData.uploadedDocuments
}

function getUploadedDocumentsForDisplay (sessionData) {
  return ensureUploadedDocuments(sessionData).map((document) => ({
    ...document,
    documentTypeLabel: getUploadedDocumentTypeLabel(document, sessionData),
    status: {
      text: document.virusStatus === 'passed' ? 'Check completed' : 'Scanning for virus',
      class: document.virusStatus === 'passed' ? 'govuk-tag--green' : 'govuk-tag--blue'
    }
  }))
}

function hasUploadedDocuments (sessionData) {
  return ensureUploadedDocuments(sessionData).length > 0
}

function parseUploadDocumentBody (body) {
  return {
    documentReference: (body.documentReference || '').trim(),
    documentType: (body.documentType || '').trim(),
    dateOfIssue: (body.dateOfIssue || '').trim(),
    attachmentFileName: (body.attachmentFileName || '').trim()
  }
}

function validateUploadDocument (values, sessionData) {
  const errors = {}
  const errorList = []
  const uploadedCount = ensureUploadedDocuments(sessionData).length

  if (uploadedCount >= MAX_UPLOADED_DOCUMENTS) {
    errors.attachment = { text: `You can upload a maximum of ${MAX_UPLOADED_DOCUMENTS} files` }
    errorList.push({
      text: `You can upload a maximum of ${MAX_UPLOADED_DOCUMENTS} files`,
      href: '#attachment'
    })

    return { errors, errorList, values }
  }

  if (!values.documentReference) {
    errors.documentReference = { text: 'Enter a document reference' }
    errorList.push({
      text: 'Enter a document reference',
      href: '#document-reference'
    })
  }

  if (!values.documentType || !getDocumentTypeValues(sessionData).includes(values.documentType)) {
    errors.documentType = { text: 'Select a document type' }
    errorList.push({
      text: 'Select a document type',
      href: '#document-type'
    })
  }

  if (!values.dateOfIssue) {
    errors.dateOfIssue = { text: 'Enter a date of issue' }
    errorList.push({
      text: 'Enter a date of issue',
      href: '#date-of-issue'
    })
  } else if (!parseArrivalDisplayDate(values.dateOfIssue)) {
    errors.dateOfIssue = { text: 'Enter a real date' }
    errorList.push({
      text: 'Enter a real date',
      href: '#date-of-issue'
    })
  }

  if (!values.attachmentFileName) {
    errors.attachment = { text: 'Upload a document' }
    errorList.push({
      text: 'Upload a document',
      href: '#attachment'
    })
  }

  return { errors, errorList, values }
}

function addUploadedDocument (sessionData, values) {
  const documents = ensureUploadedDocuments(sessionData)

  documents.push({
    id: `doc-${Date.now()}-${documents.length + 1}`,
    documentReference: values.documentReference,
    documentType: values.documentType,
    documentTypeLabel: getDocumentTypeLabel(values.documentType, sessionData),
    dateOfIssue: values.dateOfIssue,
    fileName: values.attachmentFileName,
    virusStatus: 'uploading',
    addedAt: Date.now()
  })
}

function markUploadedDocumentVirusCheckPassed (sessionData, documentId) {
  const document = ensureUploadedDocuments(sessionData).find((item) => item.id === documentId)

  if (document && document.virusStatus === 'uploading') {
    document.virusStatus = 'passed'
  }

  return document
}

function removeUploadedDocument (sessionData, documentId) {
  const documents = ensureUploadedDocuments(sessionData)
  const removeIndex = documents.findIndex((document) => document.id === documentId)

  if (removeIndex === -1) {
    return
  }

  documents.splice(removeIndex, 1)
}

function resetUploadDocumentFormState (sessionData) {
  sessionData.errorList = null
  sessionData.errors = null
  delete sessionData.documentReference
  delete sessionData.documentType
  delete sessionData.dateOfIssue
  delete sessionData.attachmentFileName
  delete sessionData.attachment
}

function trySavePendingUploadDocument (sessionData, body) {
  const values = parseUploadDocumentBody(body)

  // Nothing entered: there is no pending document to save.
  if (!values.documentReference && !values.documentType && !values.dateOfIssue && !values.attachmentFileName) {
    return { saved: false, values }
  }

  // Anything entered (a file, a reference, a date or a type) counts as a pending
  // document and must be complete, otherwise it would be silently discarded.
  const validation = validateUploadDocument(values, sessionData)

  if (validation.errorList.length) {
    return {
      saved: false,
      values,
      errorList: validation.errorList,
      errors: validation.errors
    }
  }

  addUploadedDocument(sessionData, values)

  return { saved: true, values }
}

function getUploadDocumentsReturnQuery (req) {
  if (isFromReview(req) || isAmendingNotification(req.session.data)) {
    return '?from=review'
  }

  if (isFromHub(req)) {
    return '?from=hub'
  }

  return ''
}

function renderUploadDocumentsPage (req, res, locals = {}) {
  const sessionData = req.session.data
  const formValues = locals.formValues || {
    documentReference: '',
    documentType: '',
    dateOfIssue: '',
    attachmentFileName: ''
  }
  const fromReview = isFromReview(req) || isAmendingNotification(sessionData)
  const fromHub = isFromHub(req)

  return res.render('upload-documents', {
    backLink: fromReview ? '/review-notification' : '/notification-hub',
    fromReview,
    fromHub,
    notificationReference: sessionData.notificationReference || PROTOTYPE_NOTIFICATION_REFERENCE,
    documentTypeItems: buildDocumentTypeItems(formValues.documentType, sessionData),
    uploadedDocuments: getUploadedDocumentsForDisplay(sessionData),
    formValues,
    data: sessionData,
    ...locals
  })
}

// The "Sign-in to dashboard" version remembers which notification type the
// user chose in a cookie, not in its saved data, because that data is cleared
// and replaced as notifications are started, opened and copied.
// (Registered as get and post routes, not router.use or router.all, so each
// version's router copies it. Only the entry version acts on it.)
function applyEntryType (req, res, next) {
  if (res.locals.isEntryVersion) {
    const type = readCookie(req, ENTRY_TYPE_COOKIE)

    if (ENTRY_TYPES[type]) {
      res.locals.entryType = type
      res.locals.entryTypeName = ENTRY_TYPES[type].text
    }

    Object.assign(res.locals, getEntryServiceUpdateLocals(req))
  }

  return next()
}

router.get('/{*splat}', applyEntryType)
router.post('/{*splat}', applyEntryType)

// While a template is being created in the updated versions, "Save and return"
// goes to the Review your template page instead of the overview, so users can
// see everything in the template and what still needs changing.
// (Registered as a route, not router.use, so each version's router copies it.)
router.post('/{*splat}', (req, res, next) => {
  if (
    getJourneyFormAction(req) !== 'hub' ||
    !req.session ||
    !isDesignRelease21TemplateCreate(req.session.data || {}) ||
    !hasJourneyUpdates(req.session.data || {})
  ) {
    return next()
  }

  const redirect = res.redirect.bind(res)

  res.redirect = function redirectTemplateSaveToReview (statusOrUrl, maybeUrl) {
    // The address may already carry the version prefix, such as /testing3
    const swap = (url) => typeof url === 'string'
      ? url.replace(/\/notification-hub$/, '/review-notification')
      : url

    if (typeof statusOrUrl === 'string') {
      return redirect(swap(statusOrUrl))
    }

    return redirect(statusOrUrl, swap(maybeUrl))
  }

  return next()
})

router.get('/create-notification', (req, res) => {
  const isDr21 = isDesignRelease21SessionData(req.session.data)
  const category = normaliseNotificationType(req.query.category)

  resetNotificationJourneySession(req.session.data)
  delete req.session.data.isCreatingTemplate

  // From a live animals or germinal products dashboard the type is already
  // known, so the "what are you importing" question is skipped. It is only
  // asked when there is no category, such as from the overall dashboard.
  if (isDr21 && !category) {
    return res.redirect('/notification-type')
  }

  req.session.data.startedFromCategoryDashboard = Boolean(category)
  startNotificationJourney(req.session.data, category || null)

  return res.redirect('/origin-of-the-import')
})

router.get('/notification-type', (req, res) => {
  if (!isDesignRelease21SessionData(req.session.data)) {
    return res.redirect('/create-notification')
  }

  req.session.data.errorList = null
  req.session.data.errors = null

  return renderNotificationTypePage(req, res)
})

router.post('/notification-type', (req, res) => {
  if (!isDesignRelease21SessionData(req.session.data)) {
    return res.redirect('/create-notification')
  }

  const validation = validateNotificationType(req.body.notificationType)

  if (validation.errorList.length) {
    req.session.data.errorList = validation.errorList
    req.session.data.errors = validation.errors

    return renderNotificationTypePage(req, res)
  }

  const previousType = getNotificationType(req.session.data)

  req.session.data.errorList = null
  req.session.data.errors = null
  req.session.data.startedFromCategoryDashboard = false

  if (previousType && previousType !== validation.notificationType) {
    applySpeciesSelectionToSession(req.session.data, [])
  }

  if (isCreatingTemplateJourney(req.session.data)) {
    req.session.data.notificationType = validation.notificationType
    req.session.data.notificationStatus = 'Draft'
    return res.redirect('/templates/create')
  }

  if (!req.session.data.notificationReference) {
    startNotificationJourney(req.session.data, validation.notificationType)
  } else {
    req.session.data.notificationType = validation.notificationType
    persistDraftNotification(req.session.data)
  }

  return res.redirect('/origin-of-the-import')
})

router.get('/origin-of-the-import', (req, res) => {
  ensurePrototypeNotificationReference(req.session.data)
  return renderOriginPage(req, res)
})

router.post('/origin-of-the-import', (req, res) => {
  ensurePrototypeNotificationReference(req.session.data)

  const countryOfOrigin = (req.body.countryOfOrigin || '').trim()
  const regionOfOriginRequired = (req.body.regionOfOriginRequired || '').trim()
  const regionOfOriginCodeSuffix = (req.body.regionOfOriginCodeSuffix || '').trim().toUpperCase()
  const internalReference = (req.body.internalReference || '').trim()

  req.session.data.countryOfOrigin = countryOfOrigin || null
  req.session.data.regionOfOriginRequired = regionOfOriginRequired || null
  req.session.data.internalReference = internalReference || null

  if (regionOfOriginRequired === 'Yes' && countryOfOrigin && regionOfOriginCodeSuffix) {
    const countryPrefix = getCountryRegionPrefix(countryOfOrigin)
    req.session.data.regionOfOriginCodeSuffix = regionOfOriginCodeSuffix
    req.session.data.regionOfOriginCode = countryPrefix
      ? `${countryPrefix}-${regionOfOriginCodeSuffix}`
      : regionOfOriginCodeSuffix
  } else {
    req.session.data.regionOfOriginCodeSuffix = regionOfOriginRequired === 'Yes'
      ? (regionOfOriginCodeSuffix || null)
      : null
    req.session.data.regionOfOriginCode = null
  }

  const validation = applyJourneyValidation(req.session.data, validateOriginOfImport({
    countryOfOrigin,
    regionOfOriginRequired,
    regionOfOriginCodeSuffix
  }))

  if (isJourneySoftSaveAction(getJourneyFormAction(req))) {
    req.session.data.errorList = null
    req.session.data.errors = null
    return res.redirect(getJourneySaveRedirect(getJourneyFormAction(req), '/notification-hub', req.session.data))
  }

  if (validation.errorList.length) {
    req.session.data.errorList = validation.errorList
    req.session.data.errors = validation.errors

    return renderOriginPage(req, res)
  }

  req.session.data.errorList = null
  req.session.data.errors = null

  return res.redirect(getSectionContinueRedirect(req, '/what-are-you-importing'))
})

router.get('/what-are-you-importing', (req, res) => {
  ensurePrototypeNotificationReference(req.session.data)

  if (redirectIfNoOrigin(req, res)) {
    return
  }

  delete req.session.data.commoditySearch

  return renderWhatAreYouImportingPage(req, res)
})

router.post('/what-are-you-importing', (req, res) => {
  ensurePrototypeNotificationReference(req.session.data)

  if (redirectIfNoOrigin(req, res)) {
    return
  }

  const notificationType = getNotificationType(req.session.data)
  const selectedSpecies = filterSpeciesIdsForNotificationType(
    normalizeSelectedSpecies(req.body.selectedSpecies),
    notificationType
  )
  const commoditySelections = parseCommoditySelections(req.body.commoditySelections)
    .filter((selection) => {
      if (!notificationType) {
        return true
      }

      if (selection && selection.speciesId) {
        return speciesMatchesNotificationType(selection.speciesId, notificationType)
      }

      if (selection && selection.commodityId) {
        return commodityMatchesNotificationType(getCommodityById(selection.commodityId), notificationType)
      }

      return false
    })

  if (isJourneySoftSaveAction(getJourneyFormAction(req))) {
    delete req.session.data.commoditySearch

    if (applySpeciesSelectionToSession(req.session.data, selectedSpecies)) {
      req.session.data.commoditySelections = commoditySelections.length
        ? commoditySelections
        : req.session.data.commoditySelections
    }

    req.session.data.errorList = null
    req.session.data.errors = null

    return res.redirect(getJourneySaveRedirect(getJourneyFormAction(req), '/notification-hub', req.session.data))
  }

  const validation = applyJourneyValidation(
    req.session.data,
    validateCommoditySelection(selectedSpecies, commoditySelections)
  )

  if (validation.errorList.length) {
    req.session.data.errorList = validation.errorList
    req.session.data.errors = validation.errors

    return renderWhatAreYouImportingPage(req, res)
  }

  applySpeciesSelectionToSession(req.session.data, selectedSpecies)
  if (commoditySelections.length) {
    req.session.data.commoditySelections = commoditySelections
  }

  req.session.data.errorList = null
  req.session.data.errors = null
  delete req.session.data.commoditySearch

  if (isCreatingTemplateJourney(req.session.data)) {
    return res.redirect('/notification-hub')
  }

  return res.redirect(getSectionContinueRedirect(req, '/reason-for-import'))
})

router.get('/consignment-details', (req, res) => {
  ensurePrototypeNotificationReference(req.session.data)

  if (redirectIfNoOrigin(req, res)) {
    return
  }

  if (redirectIfNoCommodity(req, res)) {
    return
  }

  if (redirectIfNoImportReason(req, res)) {
    return
  }

  return renderConsignmentDetailsPage(req, res)
})

router.post('/consignment-details', (req, res) => {
  ensurePrototypeNotificationReference(req.session.data)

  if (redirectIfNoOrigin(req, res)) {
    return
  }

  if (redirectIfNoCommodity(req, res)) {
    return
  }

  if (redirectIfNoImportReason(req, res)) {
    return
  }

  const removeCommodityId = (req.body.removeCommodity || '').trim()
  const removeSpeciesId = (req.body.removeSpecies || '').trim()

  if (removeCommodityId && getCommodityById(removeCommodityId)) {
    removeCommodityFromSession(req.session.data, removeCommodityId)
    req.session.data.errorList = null
    req.session.data.errors = null

    if (!hasCommoditySelection(req.session.data)) {
      return res.redirect('/what-are-you-importing')
    }

    return res.redirect('/consignment-details')
  }

  if (removeSpeciesId) {
    removeSpeciesFromSession(req.session.data, removeSpeciesId)
    req.session.data.errorList = null
    req.session.data.errors = null

    if (!hasCommoditySelection(req.session.data)) {
      return res.redirect('/what-are-you-importing')
    }

    return res.redirect('/consignment-details')
  }

  const speciesIds = normalizeSelectedSpecies(req.session.data.selectedSpecies)
  const numberOfAnimals = parseNumberOfAnimals(req.body, speciesIds)
  const numberOfPackages = parseNumberOfPackages(req.body, speciesIds)
  const germinalPackages = parseGerminalPackages(req.body, speciesIds)
  const germinalPackagesValidation = validateGerminalPackages(germinalPackages)
  const storageTemperature = (req.body.storageTemperature || '').trim()

  const animalValidation = applyJourneyValidation(
    req.session.data,
    validateNumberOfAnimals(numberOfAnimals, speciesIds),
    keyValuesBySpecies('numberOfAnimals', numberOfAnimals)
  )
  const packagingValidation = applyJourneyValidation(
    req.session.data,
    validateNumberOfPackages(numberOfPackages, speciesIds),
    keyValuesBySpecies('numberOfPackages', numberOfPackages)
  )
  const temperatureValidation = applyJourneyValidation(
    req.session.data,
    validateStorageTemperature(storageTemperature, req.session.data),
    { storageTemperature }
  )
  const errors = {
    ...animalValidation.errors,
    ...packagingValidation.errors,
    ...germinalPackagesValidation.errors,
    ...temperatureValidation.errors
  }
  const errorList = [
    ...animalValidation.errorList,
    ...packagingValidation.errorList,
    ...germinalPackagesValidation.errorList,
    ...temperatureValidation.errorList
  ]

  if (errorList.length > 0) {
    req.session.data.errorList = errorList
    req.session.data.errors = errors
    req.session.data.numberOfAnimals = numberOfAnimals
    req.session.data.numberOfPackages = numberOfPackages
    req.session.data.germinalPackages = germinalPackages
    req.session.data.packageType = {}
    req.session.data.storageTemperature = showsGerminalTemperatureQuestion(req.session.data)
      ? (storageTemperature || null)
      : null

    return renderConsignmentDetailsPage(req, res, {
      selectedStorageTemperature: storageTemperature
    })
  }

  req.session.data.errorList = null
  req.session.data.errors = null
  req.session.data.numberOfAnimals = numberOfAnimals
  req.session.data.numberOfPackages = numberOfPackages
  req.session.data.germinalPackages = germinalPackages
  req.session.data.packageType = {}
  req.session.data.storageTemperature = showsGerminalTemperatureQuestion(req.session.data)
    ? storageTemperature
    : null

  if (isJourneySoftSaveAction(getJourneyFormAction(req))) {
    return res.redirect(getJourneySaveRedirect(getJourneyFormAction(req), '/notification-hub', req.session.data))
  }

  return res.redirect(getSectionContinueRedirect(req, getPostConsignmentDetailsPath(req.session.data)))
})

router.get('/consignment-gross-weight', (req, res) => {
  ensurePrototypeNotificationReference(req.session.data)

  if (!showsGerminalGrossWeightField(req.session.data)) {
    return res.redirect(getNextJourneyPath('/consignment-details', req.session.data))
  }

  return renderConsignmentGrossWeightPage(req, res)
})

router.post('/consignment-gross-weight', (req, res) => {
  ensurePrototypeNotificationReference(req.session.data)

  if (!showsGerminalGrossWeightField(req.session.data)) {
    return res.redirect(getNextJourneyPath('/consignment-details', req.session.data))
  }

  const grossWeight = parseGrossWeight(req.body)

  if (isJourneySoftSaveAction(getJourneyFormAction(req))) {
    req.session.data.grossWeight = grossWeight
    req.session.data.errorList = null
    req.session.data.errors = null

    return res.redirect(getJourneySaveRedirect(getJourneyFormAction(req), '/notification-hub', req.session.data))
  }

  const validation = applyJourneyValidation(
    req.session.data,
    validateGrossWeight(grossWeight, req.session.data),
    { grossWeight }
  )

  if (validation.errorList.length) {
    req.session.data.errorList = validation.errorList
    req.session.data.errors = validation.errors

    return renderConsignmentGrossWeightPage(req, res, { grossWeight })
  }

  req.session.data.grossWeight = grossWeight
  req.session.data.errorList = null
  req.session.data.errors = null

  return res.redirect(getSectionContinueRedirect(
    req,
    getNextJourneyPath('/consignment-gross-weight', req.session.data)
  ))
})

router.get('/additional-animal-details', (req, res) => {
  ensurePrototypeNotificationReference(req.session.data)

  if (redirectIfNoOrigin(req, res)) {
    return
  }

  if (redirectIfNoCommodity(req, res)) {
    return
  }

  if (redirectIfNoImportReason(req, res)) {
    return
  }

  if (redirectIfNoConsignmentDetails(req, res)) {
    return
  }

  if (redirectIfNoAnimalIdentifiers(req, res)) {
    return
  }

  if (!requiresAdditionalAnimalDetailsPage(req.session.data)) {
    return res.redirect(getNextJourneyPath(
      hasAnimalIdentifiersRequired(req.session.data)
        ? '/animal-identification-details'
        : '/consignment-details',
      req.session.data
    ))
  }

  return renderAdditionalAnimalDetailsPage(req, res)
})

router.post('/additional-animal-details', (req, res) => {
  ensurePrototypeNotificationReference(req.session.data)

  if (redirectIfNoOrigin(req, res)) {
    return
  }

  if (redirectIfNoCommodity(req, res)) {
    return
  }

  if (redirectIfNoImportReason(req, res)) {
    return
  }

  if (redirectIfNoConsignmentDetails(req, res)) {
    return
  }

  if (redirectIfNoAnimalIdentifiers(req, res)) {
    return
  }

  if (!requiresAdditionalAnimalDetailsPage(req.session.data)) {
    return res.redirect(getNextJourneyPath(
      hasAnimalIdentifiersRequired(req.session.data)
        ? '/animal-identification-details'
        : '/consignment-details',
      req.session.data
    ))
  }

  const config = getAdditionalAnimalDetailsConfig(req.session.data)
  const certificationPurpose = (req.body.certificationPurpose || '').trim()
  const unweanedAnimals = (req.body.unweanedAnimals || '').trim()

  if (isJourneySoftSaveAction(getJourneyFormAction(req))) {
    if (config.showCertificationPurposeQuestion && certificationPurposeOptions.includes(certificationPurpose)) {
      req.session.data.certificationPurpose = certificationPurpose
    }

    if (config.showUnweanedQuestion && config.unweanedOptions.includes(unweanedAnimals)) {
      req.session.data.unweanedAnimals = unweanedAnimals
    }

    return res.redirect(getJourneySaveRedirect(getJourneyFormAction(req), '/notification-hub', req.session.data))
  }

  req.session.data.errorList = null
  req.session.data.errors = null
  req.session.data.certificationPurpose = config.showCertificationPurposeQuestion
    ? (certificationPurpose || null)
    : null
  req.session.data.unweanedAnimals = config.showUnweanedQuestion
    ? (unweanedAnimals || null)
    : null

  return res.redirect(getSectionContinueRedirect(
    req,
    getNextJourneyPath('/additional-animal-details', req.session.data)
  ))
})

router.get('/prototype/reason-for-import', (req, res) => {
  seedPrototypeSessionForReasonForImport(req.session.data)

  return res.redirect('/reason-for-import')
})

router.get('/reason-for-import', (req, res) => {
  ensurePrototypeNotificationReference(req.session.data)

  if (redirectIfNoOrigin(req, res)) {
    return
  }

  return renderReasonForImportPage(req, res)
})

// True when someone arrives at the prototype from outside it: a typed or
// shared address, a bookmark, or straight after the password page. Links and
// redirects inside the prototype carry a referrer from one of its own pages.
function isArrivingFromOutsidePrototype (req) {
  const referrer = req.get('referer') || ''

  if (!referrer) {
    return true
  }

  try {
    const referrerUrl = new URL(referrer)

    // Compare names only: the kit's dev server passes requests on to another port
    return referrerUrl.hostname !== req.hostname ||
      referrerUrl.pathname.startsWith('/manage-prototype')
  } catch (error) {
    return true
  }
}

router.get('/', (req, res) => {
  // People entering the prototype land on the index page, which lists every
  // version. Inside Design release 1 the same address is still its dashboard.
  if (!res.locals.journeyBasePath && isArrivingFromOutsidePrototype(req)) {
    return res.redirect('/index')
  }

  applyTransporterDesignChoice(req, res)

  const queryIndex = req.originalUrl.indexOf('?')
  const queryString = queryIndex === -1 ? '' : req.originalUrl.slice(queryIndex)

  // Round 1 germinals has no top-level dashboard, so the germinal dashboard is home
  if (req.session.data._isTesting4Version) {
    return res.redirect(`/germinal-products${queryString}`)
  }

  // Round 2 live animals has no top-level dashboard, so the live animals dashboard is home
  if (req.session.data._isTesting3Version) {
    return res.redirect(`/live-animals${queryString}`)
  }

  // The "Sign-in to dashboard" version has no page across all the types: its
  // home is the dashboard for the chosen type, or the start page before that
  if (res.locals.isEntryVersion) {
    return res.redirect(res.locals.entryType
      ? `${ENTRY_BASE_PATH}/${res.locals.entryType}${queryString}`
      : `${ENTRY_BASE_PATH}/start`)
  }

  if (isDesignRelease21SessionData(req.session.data)) {
    return renderOverallDashboardPage(req, res)
  }

  return renderDashboardPage(req, res)
})

// ---------------------------------------------------------------------------
// "Sign-in to dashboard" version (/entry)
//
// A start page, a sign-in step and a plain list of links lead to a dashboard
// for each notification type. There is no page across all the types. The
// version is a separate copy of Design release 2: see app/lib/entry-version.js.
// These routes only answer inside that version.
// ---------------------------------------------------------------------------
const ENTRY_BASE_PATH = '/entry'
const ENTRY_TYPE_COOKIE = 'entry-type'

function readCookie (req, name) {
  const header = String((req.headers && req.headers.cookie) || '')
  const match = header.split(';').map((part) => part.trim()).find((part) => part.indexOf(`${name}=`) === 0)

  return match ? decodeURIComponent(match.slice(name.length + 1)) : ''
}

const ENTRY_TYPES = {
  // text is the short name used on the dashboards, and with hint is the link
  // on the list layout (/entry/choose-2). altLinkText and altHint
  // are the alternative wording on /entry/choose-3, kept as a
  // separate page so the two can be compared side by side.
  'live-animals': {
    text: 'Live animals',
    hint: 'Includes livestock, horses, poultry and other birds, pets, bees, reptiles and hatching eggs.',
    altLinkText: 'Live animals from the EU',
    altHint: 'Such as livestock, pets, wild animals and zoo animals'
  },
  'germinal-products': {
    text: 'Germinal products',
    hint: 'Animal semen, ova and embryos.',
    altLinkText: 'Germinal products from the EU',
    altHint: 'Animal semen, ova and embryos'
  },
  'marine-fish': {
    text: 'Wild marine fish',
    hint: 'Wild marine fish, cephalopods and crustaceans.',
    altLinkText: 'Wild marine fish, cephalopods and crustaceans from any country',
    placeholder: true
  },
  'high-risk-plants': {
    text: 'High-risk plants',
    hint: 'Plant products that can carry plant diseases: seed and ware potatoes, wood and bark, and plants for planting.',
    altLinkText: 'High-risk plant products from the EU',
    altHint: 'Seed and ware potatoes, wood and bark, and plants for planting only',
    placeholder: true
  }
}

// The "next time you sign in" notice on the choose pages can be hidden for
// good. The choice is kept in a cookie so it survives signing out.
const ENTRY_HIDE_NOTICE_COOKIE = 'entry-hide-next-sign-in-notice'
const ENTRY_CHOOSE_PAGES = ['choose', 'choose-2', 'choose-3', 'choose-4', 'choose-5', 'choose-6']

function getEntryChooseNoticeLocals (req, page) {
  return {
    showNextSignInNotice: readCookie(req, ENTRY_HIDE_NOTICE_COOKIE) !== 'yes',
    hideNextSignInNoticeHref: `${ENTRY_BASE_PATH}/hide-next-sign-in-notice?from=${page}`
  }
}

router.get('/hide-next-sign-in-notice', (req, res, next) => {
  if (!res.locals.isEntryVersion) return next()

  const from = ENTRY_CHOOSE_PAGES.includes(req.query.from) ? req.query.from : 'choose'

  res.cookie(ENTRY_HIDE_NOTICE_COOKIE, 'yes', {
    path: ENTRY_BASE_PATH,
    sameSite: 'lax',
    maxAge: 365 * 24 * 60 * 60 * 1000
  })

  return res.redirect(`${ENTRY_BASE_PATH}/${from}`)
})

// Commodity type code shown on its own line under each type on the "choose" pages (like
// CHED-A in IPAFFS). GBN-PP is a placeholder made up for the prototype.
const ENTRY_TYPE_CODES = {
  'live-animals': 'GBN-AG',
  'germinal-products': 'GBN-AG',
  'high-risk-plants': 'GBN-PP',
  'marine-fish': 'GBN-FIS'
}

// Order of the links on the "choose" pages: wild marine fish goes last
const ENTRY_TYPE_LINK_ORDER = ['live-animals', 'germinal-products', 'high-risk-plants', 'marine-fish']

// "Service updates on the dashboard" (experimental): the dashboard shows the
// most important service update in a notification banner, with a link to the
// rest. It is switched on by a cookie set at /entry/service-updates-demo and
// switched off again at /entry/start, so the Sign-in to dashboard journey
// itself never shows it. Hidden updates are remembered in a second cookie.
const ENTRY_SERVICE_UPDATES_COOKIE = 'entry-service-updates'
const ENTRY_HIDDEN_SERVICE_UPDATES_COOKIE = 'entry-hidden-service-updates'

// Most important first. Made-up examples.
const ENTRY_SERVICE_UPDATES = [
  {
    id: 'document-uploads',
    heading: 'Problem with document uploads',
    text: 'Some people cannot upload documents. You can save your notification and add documents later.',
    date: '9 December 2026'
  },
  {
    id: 'planned-maintenance',
    heading: 'Planned maintenance on Sunday 13 December',
    text: 'This service will be unavailable from 6am to 10am.',
    date: '8 December 2026'
  },
  {
    id: 'helpline-hours',
    heading: 'Helpline hours over Christmas',
    text: 'The APHA helpline is closed from 25 to 28 December.',
    date: '7 December 2026'
  },
  // Older updates. The demo starts with these already read, so the Read tab
  // has more than one page.
  { id: 'address-book-search', heading: 'Address book search improved', text: 'You can now search across every type of address at once.', date: '1 December 2026', startsRead: true },
  { id: 'maintenance-29-november', heading: 'Planned maintenance on Sunday 29 November', text: 'This service was unavailable from 6am to 8am.', date: '24 November 2026', startsRead: true },
  { id: 'sign-in-fixed', heading: 'Sign-in problem fixed', text: 'Some people could not sign in on the morning of 18 November. This has been fixed.', date: '18 November 2026', startsRead: true },
  { id: 'sign-in-problem', heading: 'Problem signing in', text: 'Some people cannot sign in. We are working to fix this.', date: '18 November 2026', startsRead: true },
  { id: 'templates', heading: 'Templates are now available', text: 'You can save a notification as a template and use it to start new ones.', date: '12 November 2026', startsRead: true },
  { id: 'maintenance-8-november', heading: 'Planned maintenance on Sunday 8 November', text: 'This service was unavailable from 6am to 10am.', date: '3 November 2026', startsRead: true },
  { id: 'slow-uploads-fixed', heading: 'Slow document uploads fixed', text: 'Document uploads were slower than usual on 27 October. This has been fixed.', date: '28 October 2026', startsRead: true },
  { id: 'helpline-bank-holiday', heading: 'Helpline closed on the bank holiday', text: 'The APHA helpline was closed on Monday 26 October.', date: '20 October 2026', startsRead: true },
  { id: 'amend', heading: 'You can now amend a submitted notification', text: 'Open a submitted notification from your dashboard and select Amend.', date: '14 October 2026', startsRead: true },
  { id: 'maintenance-4-october', heading: 'Planned maintenance on Sunday 4 October', text: 'This service was unavailable from 6am to 8am.', date: '29 September 2026', startsRead: true },
  { id: 'service-launch', heading: 'Welcome to the import notification service', text: 'Use this service to tell APHA about live animals and germinal products you are importing from the EU.', date: '21 September 2026', startsRead: true }
]

// Updates shown on each page of the Unread and Read tabs
const ENTRY_SERVICE_UPDATES_PAGE_SIZE = 10

// One page of a tab's updates, with the items for the GOV.UK pagination
// component. Each tab has its own page number in the address, and the Read
// tab's links end in #read so that tab stays open.
function paginateEntryServiceUpdates (updates, requestedPage, pageParam, otherParams, hash) {
  const totalPages = Math.max(1, Math.ceil(updates.length / ENTRY_SERVICE_UPDATES_PAGE_SIZE))
  const page = Math.min(Math.max(1, Number(requestedPage) || 1), totalPages)
  const start = (page - 1) * ENTRY_SERVICE_UPDATES_PAGE_SIZE
  const hrefFor = (number) => {
    const params = new URLSearchParams(otherParams)

    if (number > 1) {
      params.set(pageParam, String(number))
    }

    const query = params.toString()

    return `${ENTRY_BASE_PATH}/service-updates${query ? `?${query}` : ''}${hash}`
  }

  return {
    updates: updates.slice(start, start + ENTRY_SERVICE_UPDATES_PAGE_SIZE),
    from: updates.length ? start + 1 : 0,
    to: Math.min(start + ENTRY_SERVICE_UPDATES_PAGE_SIZE, updates.length),
    total: updates.length,
    pagination: totalPages > 1
      ? {
          previous: page > 1 ? { href: hrefFor(page - 1) } : null,
          next: page < totalPages ? { href: hrefFor(page + 1) } : null,
          items: Array.from({ length: totalPages }, (unused, index) => ({
            number: index + 1,
            href: hrefFor(index + 1),
            current: index + 1 === page
          }))
        }
      : null
  }
}

function getHiddenEntryServiceUpdateIds (req) {
  return readCookie(req, ENTRY_HIDDEN_SERVICE_UPDATES_COOKIE)
    .split(',')
    .filter((id) => ENTRY_SERVICE_UPDATES.some((update) => update.id === id))
}

function getEntryServiceUpdateLocals (req) {
  if (readCookie(req, ENTRY_SERVICE_UPDATES_COOKIE) !== 'on') {
    return {}
  }

  const hiddenIds = getHiddenEntryServiceUpdateIds(req)
  const visibleUpdates = ENTRY_SERVICE_UPDATES.filter((update) => !hiddenIds.includes(update.id))

  return {
    serviceUpdatesOn: true,
    // The banner shows the first update that has not been hidden. No banner
    // when there are none.
    serviceUpdate: visibleUpdates[0] || null,
    moreServiceUpdatesCount: Math.max(visibleUpdates.length - 1, 0),
    // Updates the user has not marked as read. Hiding an update from the
    // dashboard banner and marking it as read are the same thing.
    unreadServiceUpdates: visibleUpdates,
    readServiceUpdates: ENTRY_SERVICE_UPDATES.filter((update) => hiddenIds.includes(update.id))
  }
}

function getEntryServiceUpdatesDashboardPath (res) {
  return `${ENTRY_BASE_PATH}/${res.locals.entryType || 'live-animals'}`
}

router.get('/service-updates-demo', (req, res, next) => {
  if (!res.locals.isEntryVersion) return next()

  const cookieOptions = { path: ENTRY_BASE_PATH, sameSite: 'lax' }

  res.cookie(ENTRY_TYPE_COOKIE, 'live-animals', cookieOptions)
  res.cookie(ENTRY_SERVICE_UPDATES_COOKIE, 'on', cookieOptions)
  // Start with the three newest updates unread and the older ones read
  res.cookie(
    ENTRY_HIDDEN_SERVICE_UPDATES_COOKIE,
    ENTRY_SERVICE_UPDATES.filter((update) => update.startsRead).map((update) => update.id).join(','),
    { ...cookieOptions, maxAge: 365 * 24 * 60 * 60 * 1000 }
  )

  return res.redirect(`${ENTRY_BASE_PATH}/live-animals`)
})

router.get('/hide-service-update', (req, res, next) => {
  if (!res.locals.isEntryVersion) return next()

  const id = String(req.query.id || '')
  const hiddenIds = getHiddenEntryServiceUpdateIds(req)

  if (ENTRY_SERVICE_UPDATES.some((update) => update.id === id) && !hiddenIds.includes(id)) {
    hiddenIds.push(id)
  }

  res.cookie(ENTRY_HIDDEN_SERVICE_UPDATES_COOKIE, hiddenIds.join(','), {
    path: ENTRY_BASE_PATH,
    sameSite: 'lax',
    maxAge: 365 * 24 * 60 * 60 * 1000
  })

  return res.redirect(getEntryServiceUpdatesDashboardPath(res))
})

// "Mark as read" on the Service updates page: the update moves to the Read
// tab and is no longer shown on the dashboard
router.post('/mark-service-update-read', (req, res, next) => {
  if (!res.locals.isEntryVersion) return next()

  const id = String((req.body && req.body.id) || '')
  const hiddenIds = getHiddenEntryServiceUpdateIds(req)

  if (ENTRY_SERVICE_UPDATES.some((update) => update.id === id) && !hiddenIds.includes(id)) {
    hiddenIds.push(id)
  }

  res.cookie(ENTRY_HIDDEN_SERVICE_UPDATES_COOKIE, hiddenIds.join(','), {
    path: ENTRY_BASE_PATH,
    sameSite: 'lax',
    maxAge: 365 * 24 * 60 * 60 * 1000
  })

  return res.redirect(`${ENTRY_BASE_PATH}/service-updates`)
})

// "Mark as unread" on the Read tab: the update goes back to the Unread tab
// and can show on the dashboard again
router.post('/mark-service-update-unread', (req, res, next) => {
  if (!res.locals.isEntryVersion) return next()

  const id = String((req.body && req.body.id) || '')
  const hiddenIds = getHiddenEntryServiceUpdateIds(req).filter((hiddenId) => hiddenId !== id)

  res.cookie(ENTRY_HIDDEN_SERVICE_UPDATES_COOKIE, hiddenIds.join(','), {
    path: ENTRY_BASE_PATH,
    sameSite: 'lax',
    maxAge: 365 * 24 * 60 * 60 * 1000
  })

  // Stay on the Read tab
  return res.redirect(`${ENTRY_BASE_PATH}/service-updates#read`)
})

router.get('/service-updates', (req, res, next) => {
  if (!res.locals.isEntryVersion) return next()

  const unreadPageQuery = req.query.unreadPage ? { unreadPage: String(req.query.unreadPage) } : {}
  const readPageQuery = req.query.readPage ? { readPage: String(req.query.readPage) } : {}

  return res.render('service-updates', {
    unreadPage: paginateEntryServiceUpdates(res.locals.unreadServiceUpdates || [], req.query.unreadPage, 'unreadPage', readPageQuery, '#unread'),
    readPage: paginateEntryServiceUpdates(res.locals.readServiceUpdates || [], req.query.readPage, 'readPage', unreadPageQuery, '#read'),
    serviceNavActive: 'service-updates',
    backLink: getEntryServiceUpdatesDashboardPath(res)
  })
})

router.get('/start', (req, res, next) => {
  if (!res.locals.isEntryVersion) return next()

  // Starting the Sign-in to dashboard journey switches the service updates off
  res.clearCookie(ENTRY_SERVICE_UPDATES_COOKIE, { path: ENTRY_BASE_PATH })

  return res.render('start', { signInHref: `${ENTRY_BASE_PATH}/sign-in` })
})

router.get('/sign-in', (req, res, next) => {
  if (!res.locals.isEntryVersion) return next()

  return res.render('sign-in', {
    formAction: `${ENTRY_BASE_PATH}/sign-in`,
    backLink: `${ENTRY_BASE_PATH}/start`
  })
})

router.post('/sign-in', (req, res, next) => {
  if (!res.locals.isEntryVersion) return next()

  return res.redirect(`${ENTRY_BASE_PATH}/choose`)
})

// Second version (/entry/choose-2): the original list of links with short names
router.get('/choose-2', (req, res, next) => {
  if (!res.locals.isEntryVersion) return next()

  return res.render('choose-links', {
    ...getEntryChooseNoticeLocals(req, 'choose-2'),
    typeItems: ENTRY_TYPE_LINK_ORDER.map((value) => ({
      code: ENTRY_TYPE_CODES[value],
      text: ENTRY_TYPES[value].text,
      hint: ENTRY_TYPES[value].hint,
      href: `${ENTRY_BASE_PATH}/go/${value}`
    }))
  })
})

// Third version: the alternative link wording, for side-by-side comparison
router.get('/choose-3', (req, res, next) => {
  if (!res.locals.isEntryVersion) return next()

  return res.render('choose-links', {
    ...getEntryChooseNoticeLocals(req, 'choose-3'),
    typeItems: ENTRY_TYPE_LINK_ORDER.map((value) => ({
      code: ENTRY_TYPE_CODES[value],
      text: ENTRY_TYPES[value].altLinkText,
      hint: ENTRY_TYPES[value].altHint,
      href: `${ENTRY_BASE_PATH}/go/${value}`
    }))
  })
})

// Third wording: "from the EU" and "from any country" move out of the link
// and into the text underneath it
const ENTRY_TYPE_WORDING_3 = {
  'live-animals': {
    text: 'Live animals',
    hint: 'From the EU, such as livestock, pets, wild animals and zoo animals'
  },
  'germinal-products': {
    text: 'Germinal products',
    hint: 'From the EU: animal semen, ova and embryos'
  },
  'marine-fish': {
    text: 'Wild marine fish, cephalopods and crustaceans',
    hint: 'From any country'
  },
  'high-risk-plants': {
    text: 'High-risk plant products',
    hint: 'From the EU: seed and ware potatoes, wood and bark, and plants for planting only'
  }
}

router.get('/choose-4', (req, res, next) => {
  if (!res.locals.isEntryVersion) return next()

  return res.render('choose-links', {
    ...getEntryChooseNoticeLocals(req, 'choose-4'),
    typeItems: ENTRY_TYPE_LINK_ORDER.map((value) => ({
      code: ENTRY_TYPE_CODES[value],
      ...ENTRY_TYPE_WORDING_3[value],
      href: `${ENTRY_BASE_PATH}/go/${value}`
    }))
  })
})

// Fifth version: the same wording as /entry/choose-4, shown as a card for
// each import type instead of a list of links
router.get('/choose-5', (req, res, next) => {
  if (!res.locals.isEntryVersion) return next()

  return res.render('choose-links', {
    ...getEntryChooseNoticeLocals(req, 'choose-5'),
    typeLayout: 'cards',
    typeItems: ENTRY_TYPE_LINK_ORDER.map((value) => ({
      code: ENTRY_TYPE_CODES[value],
      ...ENTRY_TYPE_WORDING_3[value],
      href: `${ENTRY_BASE_PATH}/go/${value}`
    }))
  })
})

// Sixth version: the cards from /entry/choose-5 stacked in one column
router.get('/choose-6', (req, res, next) => {
  if (!res.locals.isEntryVersion) return next()

  return res.render('choose-links', {
    ...getEntryChooseNoticeLocals(req, 'choose-6'),
    typeLayout: 'cards',
    typeCardsStacked: true,
    typeItems: ENTRY_TYPE_LINK_ORDER.map((value) => ({
      code: ENTRY_TYPE_CODES[value],
      ...ENTRY_TYPE_WORDING_3[value],
      href: `${ENTRY_BASE_PATH}/go/${value}`
    }))
  })
})

// Layout 1, used in the journey (/entry/choose): the stacked cards from /entry/choose-6 with the code
// right-aligned at the top of each card
router.get('/choose', (req, res, next) => {
  if (!res.locals.isEntryVersion) return next()

  return res.render('choose-links', {
    ...getEntryChooseNoticeLocals(req, 'choose'),
    typeLayout: 'cards',
    typeCardsStacked: true,
    typeCodeRightAligned: true,
    typeItems: ENTRY_TYPE_LINK_ORDER.map((value) => ({
      code: ENTRY_TYPE_CODES[value],
      ...ENTRY_TYPE_WORDING_3[value],
      href: `${ENTRY_BASE_PATH}/go/${value}`
    }))
  })
})

// Remembers the chosen type and opens its dashboard
router.get('/go/:type', (req, res, next) => {
  if (!res.locals.isEntryVersion) return next()

  const type = String(req.params.type || '')

  if (!ENTRY_TYPES[type]) {
    return res.redirect(`${ENTRY_BASE_PATH}/choose`)
  }

  res.cookie(ENTRY_TYPE_COOKIE, type, { path: ENTRY_BASE_PATH, sameSite: 'lax' })

  return res.redirect(`${ENTRY_BASE_PATH}/${type}`)
})

// Types with no journey in the prototype yet get a placeholder dashboard
Object.keys(ENTRY_TYPES)
  .filter((type) => ENTRY_TYPES[type].placeholder)
  .forEach((type) => {
    router.get(`/${type}`, (req, res, next) => {
      if (!res.locals.isEntryVersion) return next()

      return res.render('placeholder-dashboard', {
        serviceNavActive: 'dashboard',
        placeholderTypeName: ENTRY_TYPES[type].text
      })
    })
  })

router.get('/live-animals', (req, res) => {
  return renderDashboardPage(req, res)
})

router.get('/germinal-products', (req, res) => {
  return renderDashboardPage(req, res)
})

router.get('/templates', (req, res) => {
  return renderDashboardTemplatesPage(req, res)
})

router.get('/templates/create', (req, res) => {
  return renderCreateTemplatePage(req, res)
})

router.post('/templates/create', (req, res) => {
  return handleCreateTemplatePage(req, res)
})

router.get('/templates/save', (req, res) => {
  return handleSaveTemplateFromHub(req, res)
})

router.get('/templates/discard', (req, res) => {
  return renderDiscardTemplatePage(req, res)
})

router.post('/templates/discard', (req, res) => {
  return handleDiscardTemplatePage(req, res)
})

router.get('/templates/:templateId', (req, res) => {
  return renderViewTemplatePage(req, res)
})

router.post('/templates/:templateId', (req, res) => {
  return handleViewTemplatePage(req, res)
})

router.get('/templates/:templateId/change/:section', (req, res) => {
  return handleChangeTemplateSectionPage(req, res)
})

router.get('/templates/:templateId/use', (req, res) => {
  if (!isDesignRelease2SessionData(req.session.data)) {
    return res.redirect('/')
  }

  const template = getDashboardTemplateById(req.params.templateId, req.session.data)

  if (!template) {
    return res.redirect('/templates')
  }

  // Using a template is about checking what it filled in, so the new
  // notification opens on its review page, where blank and incomplete answers
  // show up. Worked out before the reset below, which clears the version from
  // the session.
  const opensOnReview = isDesignRelease21SessionData(req.session.data)

  resetNotificationJourneySession(req.session.data)
  seedNotificationSessionFromTemplate(req.session.data, template)
  persistDraftNotification(req.session.data)

  if (opensOnReview) {
    return res.redirect('/review-notification')
  }

  return res.redirect('/notification-hub')
})

router.get('/templates/:templateId/edit', (req, res) => {
  return handleEditTemplatePage(req, res)
})

router.get('/templates/:templateId/delete', (req, res) => {
  return renderDeleteTemplatePage(req, res)
})

router.post('/templates/:templateId/delete', (req, res) => {
  return handleDeleteTemplatePage(req, res)
})

router.get('/notifications/make-template', (req, res) => {
  if (!canMakeTemplateFromNotification(req.session.data)) {
    return res.redirect(getDashboardBackLink(req.session.data) || '/')
  }

  const submittedId = (req.query.submitted || '').trim()
  const reference = (req.query.reference || '').trim()
  const sourceSnapshot = getCopyAsNewSourceSnapshot(req.session.data, {
    submittedId,
    reference
  })

  if (!sourceSnapshot) {
    return res.redirect(getDashboardBackLink(req.session.data))
  }

  const backLink = submittedId
    ? `/review-notification?submitted=${encodeURIComponent(submittedId)}`
    : `/review-notification?reference=${encodeURIComponent(reference)}`
  const loaded = loadNotificationIntoTemplateSession(req.session.data, sourceSnapshot, backLink)

  if (!loaded) {
    return res.redirect(backLink)
  }

  return res.redirect('/templates/create')
})

router.get('/notifications/make-template/cancel', (req, res) => {
  if (!canMakeTemplateFromNotification(req.session.data)) {
    return res.redirect('/templates')
  }

  const backLink = req.session.data.makeTemplateBackLink || getDashboardBackLink(req.session.data)

  resetNotificationJourneySession(req.session.data)

  return res.redirect(backLink)
})

router.get('/notifications/copy-as-new', (req, res) => {
  if (!isDesignRelease2SessionData(req.session.data)) {
    return res.redirect('/')
  }

  const submittedId = (req.query.submitted || '').trim()
  const reference = (req.query.reference || '').trim()
  const sourceSnapshot = getCopyAsNewSourceSnapshot(req.session.data, {
    submittedId,
    reference
  })

  if (!sourceSnapshot) {
    return res.redirect(getDashboardBackLink(req.session.data))
  }

  const copied = copyNotificationAsNewIntoSession(req.session.data, sourceSnapshot)

  if (!copied) {
    return res.redirect(getDashboardBackLink(req.session.data))
  }

  return res.redirect('/notification-hub')
})

router.get('/notifications/amend', (req, res) => {
  // An Amend example on the dashboard is already being amended, so
  // it opens in the amend state without asking to confirm.
  if (hasJourneyUpdates(req.session.data) && String(req.query.resume || '') === '1') {
    return startAmendNotification(req, res)
  }

  if (isDesignRelease21SessionData(req.session.data)) {
    return renderAmendNotificationPage(req, res)
  }

  return startAmendNotification(req, res)
})

router.post('/notifications/amend', (req, res) => {
  return startAmendNotification(req, res)
})

// Testing 3 asks the user to confirm on its own page, like delete, instead of
// in a modal. The page links back to wherever the user chose to cancel from.
function getCancelAmendBackLink (req) {
  const fallback = '/review-notification'
  const basePath = getDesignReleaseBasePath(req.session.data)
  const returnTo = String(req.query.returnTo || '').trim()

  if (
    !basePath ||
    !returnTo.startsWith(`${basePath}/`) ||
    returnTo.startsWith('//') ||
    returnTo.startsWith(`${basePath}/notifications/cancel-amend`)
  ) {
    return fallback
  }

  return returnTo
}

function renderCancelAmendNotificationPage (req, res) {
  const sessionData = req.session.data

  if (sessionData.notificationStatus !== 'Amend') {
    return res.redirect('/review-notification')
  }

  const reference = String(
    (sessionData.amendingFrom && sessionData.amendingFrom.reference) ||
    sessionData.notificationReference ||
    ''
  ).trim()

  return res.render('cancel-amend-notification', {
    pageName: 'Cancel this amendment?',
    confirmText: 'Any changes you have made to this notification will not be saved.',
    summaryRows: buildDeleteNotificationSummaryRows(sessionData, {
      reference,
      metadata: getDashboardNotificationMetadata(sessionData, reference) || {}
    }),
    backLink: getCancelAmendBackLink(req),
    notificationReference: reference,
    cancelAmendAction: '/notifications/cancel-amend'
  })
}

router.get('/notifications/cancel-amend', (req, res) => {
  if (isRound2TestingSessionData(req.session.data)) {
    return renderCancelAmendNotificationPage(req, res)
  }

  return cancelAmendNotification(req, res)
})

router.post('/notifications/cancel-amend', (req, res) => {
  return cancelAmendNotification(req, res)
})

function cancelAmendNotification (req, res) {
  if (!isDesignRelease2SessionData(req.session.data)) {
    return res.redirect('/')
  }

  const amendingFrom = req.session.data.amendingFrom || {}
  const submittedId = String(amendingFrom.submittedId || '').trim()
  const reference = String(
    amendingFrom.reference || req.session.data.notificationReference || ''
  ).trim()

  delete req.session.data.amendingFrom
  delete req.session.data.amendOriginalSnapshot
  delete req.session.data.notificationStatus
  req.session.data.errorList = null
  req.session.data.errors = null

  if (submittedId) {
    return res.redirect(`/review-notification?submitted=${encodeURIComponent(submittedId)}`)
  }

  if (reference) {
    return res.redirect(`/review-notification?reference=${encodeURIComponent(reference)}`)
  }

  return res.redirect(getDashboardBackLink(req.session.data))
}

router.get('/actions', (req, res) => {
  return renderDashboardActionsPage(req, res)
})

router.get('/changes', (req, res) => {
  return renderDashboardChangesPage(req, res)
})

router.get('/inspection', (req, res) => {
  return renderDashboardInspectionPage(req, res)
})

router.get('/index', (req, res) => {
  return res.render('index')
})

router.get('/dashboard', (req, res) => {
  const queryString = new URLSearchParams(req.query).toString()

  if (isDesignRelease21SessionData(req.session.data)) {
    if (queryString) {
      return res.redirect(`/live-animals?${queryString}`)
    }

    return res.redirect('/')
  }

  return res.redirect(queryString ? `/?${queryString}` : '/')
})

// Shortcut into the transporter redesign from the prototype index page: opens
// an example notification on its overview page, complete apart from the
// transporter, with the redesign switched on, so the task is one click away.
const TRANSPORTER_REDESIGN_EXAMPLE_REFERENCE = 'GBN-AG-26-7K8M2S'

router.get('/transporter-redesign-start', (req, res, next) => {
  if (res.locals.journeyBasePath !== TRANSPORTER_TYPE_FLOW_BASE) {
    return next()
  }

  const metadata = getDashboardNotificationMetadata(req.session.data, TRANSPORTER_REDESIGN_EXAMPLE_REFERENCE)

  if (!metadata) {
    req.session.data.transporterDesign = 'new'
    return res.redirect('/')
  }

  loadDraftSnapshotIntoSession(
    req.session.data,
    metadata.snapshot || buildDashboardNotificationSnapshot(metadata)
  )
  // Loading a draft clears everything else, so choose the design afterwards
  req.session.data.transporterDesign = 'new'
  // Start with no transporter chosen, so the redesign opens on its first
  // question (the transporter type)
  req.session.data.transporterId = null
  req.session.data.transporter = null

  return res.redirect('/notification-hub')
})

router.get('/notification-hub', (req, res) => {
  return renderNotificationHubPage(req, res)
})

router.get('/address-book', (req, res) => {
  return renderAddressBookPage(req, res)
})

router.get('/address-book/add', (req, res) => {
  const addressBookBasePath = getAddressBookBasePath(res)
  const fromSection = (req.query.from || '').trim()

  req.session.data.addressBookBuiltGroup = null

  if (fromSection === CONTACT_ADDRESS_RETURN_ID) {
    setAddressBookContactReturn(req.session.data)
    return res.redirect(`${addressBookBasePath}/add/lookup`)
  }

  if (fromSection) {
    if (!setAddressBookConsignmentReturn(req.session.data, fromSection)) {
      return res.redirect(`${addressBookBasePath}/add/lookup`)
    }

    return res.redirect(`${addressBookBasePath}/add/lookup`)
  }

  clearAddressBookConsignmentReturn(req.session.data)
  req.session.data.addressBookAddressType = null
  req.session.data.addressBookAddressCategory = null
  req.session.data.addressBookAddingTransporter = null
  req.session.data.addressBookHideSearch = false
  req.session.data.addressBookShowManualAddress = false
  req.session.data.addressBookManualAddress = null
  req.session.data.addressBookPendingManualAddress = null
  req.session.data.addressBookAddressUses = null
  req.session.data.addressBookOriginUses = null
  req.session.data.addressBookLookup = null
  req.session.data.addressBookLookupAddressId = null

  return renderAddressBookAddPage(req, res)
})

router.post('/address-book/add', (req, res) => {
  const isDr2 = Boolean(res.locals.isDesignRelease2Version)
  const addressBookBasePath = getAddressBookBasePath(res)
  const validation = validateAddressBookAddressType(req.body.addressType)

  req.session.data.errorList = null
  req.session.data.errors = null

  // Design release 1 (as built): choose a group of address types, not one type
  if (req.session.data._isDesignRelease1BuiltVersion) {
    const builtGroup = String(req.body.addressType || '').trim()

    if (builtGroup === 'transporter') {
      req.session.data.addressBookAddingTransporter = true
      req.session.data.transporterAddType = null
      return res.redirect('/transporter/add')
    }

    if (!AS_BUILT_ADDRESS_GROUPS[builtGroup]) {
      req.session.data.errors = {
        addressType: { text: 'Select an address type' }
      }
      req.session.data.errorList = [{
        text: 'Select an address type',
        href: '#address-type-origin-or-consignor'
      }]

      return renderAddressBookAddPage(req, res, { selectedAddressType: '' })
    }

    req.session.data.addressBookBuiltGroup = builtGroup
    req.session.data.addressBookAddressType = AS_BUILT_ADDRESS_GROUPS[builtGroup][0]
    req.session.data.addressBookManualAddress = null

    return res.redirect(`${addressBookBasePath}/add/lookup`)
  }

  if (isDr2) {
    const isCombinedDesign = isCombinedAddressBookDesign(req, res)
    const combinedType = isCombinedDesign
      ? ADDRESS_BOOK_COMBINED_ADD_TYPES.find((item) => item.value === validation.value)
      : null
    const category = isCombinedDesign
      ? (combinedType ? getAddressBookAddCategory(combinedType.category) : null)
      : getAddressBookAddCategory(validation.value)

    if (!category) {
      req.session.data.errors = {
        addressType: {
          text: 'Select an address type'
        }
      }
      req.session.data.errorList = [{
        text: 'Select an address type',
        href: isCombinedDesign ? '#address-type-place-of-origin' : '#address-type-origin-and-consignor'
      }]

      return renderAddressBookAddPage(req, res, {
        selectedAddressType: validation.value
      })
    }

    req.session.data.addressBookAddressCategory = category.value
    req.session.data.addressBookAddressType = category.defaultAddressType
    req.session.data.addressBookAddingTransporter = null
    req.session.data.addressBookHideSearch = false
    req.session.data.addressBookShowManualAddress = false
    req.session.data.addressBookAddressUses = null

    // The individual type chosen is carried forward: it is the address type,
    // and it is already ticked on "What can this address be used for?"
    if (combinedType && combinedType.addressType) {
      req.session.data.addressBookAddressType = combinedType.addressType
      req.session.data.addressBookAddressUses = [combinedType.addressType]
    }

    if (category.value === 'transporter') {
      req.session.data.addressBookAddingTransporter = true
      req.session.data.transporterAddType = null

      // Commercial or private was chosen here, so skip "Choose a transporter type"
      if (combinedType && combinedType.transporterType) {
        req.session.data.transporterAddType = combinedType.transporterType
        return res.redirect(`/transporter/add/${combinedType.transporterType}`)
      }

      return res.redirect('/transporter/add')
    }

    if (addressBookCategoryUsesLookup(category.value)) {
      req.session.data.addressBookLookupAddressId = null
      req.session.data.addressBookLookup = null
      req.session.data.addressBookManualAddress = null
      return res.redirect(`${addressBookBasePath}/add/find-address`)
    }

    return res.redirect(`${addressBookBasePath}/add/lookup`)
  }

  req.session.data.addressBookAddressType = validation.value || null

  if (!addressBookAddressTypeValues.includes(validation.value)) {
    return res.redirect(addressBookBasePath)
  }

  return res.redirect(`${addressBookBasePath}/add/lookup`)
})

router.get('/address-book/add/lookup', (req, res) => {
  const fromSection = (req.query.from || '').trim()

  if (fromSection === CONTACT_ADDRESS_RETURN_ID) {
    setAddressBookContactReturn(req.session.data)
  } else if (fromSection) {
    setAddressBookConsignmentReturn(req.session.data, fromSection)
  }

  if (redirectIfNoAddressBookAddressType(req, res)) {
    return
  }

  if (res.locals.isDesignRelease2Version && isAddressBookUsageCategory(req.session.data.addressBookAddressCategory)) {
    // A UK address starts on the find an address page
    if (
      addressBookCategoryUsesLookup(req.session.data.addressBookAddressCategory) &&
      !req.session.data.addressBookLookupAddressId &&
      !req.session.data.addressBookManualAddress &&
      !isManualAddressRequest(req)
    ) {
      return res.redirect(`${getAddressBookBasePath(res)}/add/find-address`)
    }

    return renderAddressBookAddDetailsPage(req, res, isManualAddressRequest(req) ? { showManualAddress: true } : {})
  }

  return renderAddressBookLookupPage(req, res)
})

router.post('/address-book/add/lookup', (req, res) => {
  const action = (req.body.action || '').trim()
  const addressBookLookupAddressId = (req.body.addressBookLookupAddressId || '').trim()
  const lookupManualAddress = getAddressDetailsFromLookup(addressBookLookupAddressId)
  const manualAddress = {
    ...(lookupManualAddress || {}),
    ...parseAddressBookManualAddressBody(req.body)
  }

  if (action === 'cancel') {
    const addressBookBasePath = getAddressBookBasePath(res)

    req.session.data.errorList = null
    req.session.data.errors = null
    req.session.data.addressBookShowManualAddress = false
    req.session.data.addressBookManualAddress = null
    req.session.data.addressBookPendingManualAddress = null
    req.session.data.addressBookLookup = null
    req.session.data.addressBookLookupAddressId = null
    req.session.data.addressBookAddressType = null
    req.session.data.addressBookAddressUses = null
    req.session.data.addressBookOriginUses = null

    return res.redirect(getAddressBookCancelHref(req.session.data, addressBookBasePath))
  }

  if (redirectIfNoAddressBookAddressType(req, res)) {
    return
  }

  if (res.locals.isDesignRelease2Version && isAddressBookUsageCategory(req.session.data.addressBookAddressCategory)) {
    return handleAddressBookAddDetailsPost(req, res)
  }

  const validation = validateAddressBookManualAddress(manualAddress)

  if (validation.errorList.length) {
    req.session.data.errorList = validation.errorList
    req.session.data.errors = validation.errors
    req.session.data.addressBookManualAddress = validation.value
    req.session.data.addressBookShowManualAddress = true
    req.session.data.addressBookLookup = (req.body.addressBookLookup || '').trim()
    req.session.data.addressBookLookupAddressId = addressBookLookupAddressId || null

    return renderAddressBookLookupPage(req, res, {
      manualAddress: validation.value,
      showManualAddress: true,
      addressLookup: (req.body.addressBookLookup || '').trim(),
      selectedLookupAddressId: addressBookLookupAddressId
    })
  }

  req.session.data.errorList = null
  req.session.data.errors = null

  // Design release 1 (as built): the page also asks what else the address
  // should be used for, and can save the address without choosing it
  if (req.session.data._isDesignRelease1BuiltVersion) {
    const builtGroupTypes = AS_BUILT_ADDRESS_GROUPS[req.session.data.addressBookBuiltGroup]

    // Added from the address book: the checkboxes say what the address is for
    if (!getAddressBookConsignmentReturn(req.session.data) && builtGroupTypes) {
      const selectedUses = [].concat(req.body.addressUses || [])
        .map((value) => String(value).trim())
        .filter((value) => builtGroupTypes.includes(value))

      if (!selectedUses.length) {
        req.session.data.errors = {
          addressUses: { text: 'Select where this address can be used' }
        }
        req.session.data.errorList = [{
          text: 'Select where this address can be used',
          href: '#addressUses'
        }]
        req.session.data.addressBookManualAddress = validation.value

        return renderAddressBookLookupPage(req, res, {
          manualAddress: validation.value,
          showManualAddress: true
        })
      }

      const bookResult = saveAddressBookEntry(req.session.data, validation.value, {
        addressTypes: selectedUses
      })

      req.session.data.addressBookBuiltGroup = null

      return res.redirect(bookResult.redirectTo)
    }

    const mainAddressType = req.session.data.addressBookAddressType
    const allowedOtherUses = AS_BUILT_OTHER_ADDRESS_USES[mainAddressType] || []
    const otherUses = [].concat(req.body.otherAddressUses || [])
      .map((value) => String(value).trim())
      .filter((value) => allowedOtherUses.includes(value))
    const builtResult = saveAddressBookEntry(req.session.data, validation.value, {
      addressTypes: [mainAddressType, ...otherUses].filter(Boolean),
      skipConsignmentSelect: action === 'save-return'
    })

    return res.redirect(builtResult.redirectTo)
  }

  const { redirectTo } = saveAddressBookEntry(req.session.data, validation.value)

  return res.redirect(redirectTo)
})

router.get('/address-book/add/usage', (req, res) => {
  const addressBookBasePath = getAddressBookBasePath(res)
  const category = req.session.data.addressBookAddressCategory

  if (!res.locals.isDesignRelease2Version) {
    return res.redirect(`${getAddressBookBasePath(res)}/add`)
  }

  if (!isAddressBookUsageCategory(category)) {
    return res.redirect(`${addressBookBasePath}/add`)
  }

  if (!req.session.data.addressBookPendingManualAddress) {
    return res.redirect(`${addressBookBasePath}/add/lookup`)
  }

  return renderAddressBookAddUsagePage(req, res)
})

router.post('/address-book/add/usage', (req, res) => {
  const addressBookBasePath = getAddressBookBasePath(res)
  const category = req.session.data.addressBookAddressCategory
  const selectedAddressUses = parseAddressBookUses(req.body.addressUses, category)
  const firstUseOption = getAddressBookUsageOptions(category)[0]

  if (!res.locals.isDesignRelease2Version) {
    return res.redirect(`${getAddressBookBasePath(res)}/add`)
  }

  if (!isAddressBookUsageCategory(category)) {
    return res.redirect(`${addressBookBasePath}/add`)
  }

  const pendingAddress = req.session.data.addressBookPendingManualAddress

  if (!pendingAddress) {
    return res.redirect(`${addressBookBasePath}/add/lookup`)
  }

  req.session.data.errorList = null
  req.session.data.errors = null
  req.session.data.addressBookAddressUses = selectedAddressUses
  req.session.data.addressBookOriginUses = null

  if (!selectedAddressUses.length) {
    req.session.data.errors = {
      addressUses: {
        text: 'Select what this address can be used for'
      }
    }
    req.session.data.errorList = [{
      text: 'Select what this address can be used for',
      href: firstUseOption ? `#address-use-${firstUseOption.value}` : '#address-uses-error'
    }]

    return renderAddressBookAddUsagePage(req, res, {
      selectedAddressUses
    })
  }

  const { redirectTo } = saveAddressBookEntry(req.session.data, pendingAddress, {
    addressTypes: selectedAddressUses
  })

  return res.redirect(redirectTo)
})

router.get('/address-book/:addressId/edit', (req, res) => {
  return renderAddressBookEditPage(req, res)
})

router.post('/address-book/:addressId/edit', (req, res) => {
  const addressId = (req.params.addressId || '').trim()
  const action = (req.body.action || '').trim()
  const addressBookBasePath = getAddressBookBasePath(res)
  const returnPath = getSafeReturnPath(
    req.query.return,
    `${addressBookBasePath}/${addressId}`,
    addressBookBasePath
  )
  const entry = findAddressBookEntry(addressId, req.session.data)

  if (!entry) {
    return res.redirect(getSafeReturnPath(req.query.return, addressBookBasePath))
  }

  if (action === 'cancel') {
    req.session.data.errorList = null
    req.session.data.errors = null

    return res.redirect(returnPath)
  }

  const manualAddress = parseAddressBookManualAddressBody(req.body)
  const validation = validateAddressBookManualAddress(manualAddress)
  const hasUpdates = hasJourneyUpdates(req.session.data)
  const canChangeUses = hasUpdates && getAddressBookEntryUseOptions(entry).length > 0
  const selectedAddressUses = canChangeUses
    ? parseAddressBookUses(req.body.addressUses, entry.category)
    : []

  if (canChangeUses && !selectedAddressUses.length) {
    validation.errors.addressUses = { text: 'Select what this address can be used for' }
    validation.errorList.push({
      text: 'Select what this address can be used for',
      href: '#addressUses'
    })
  }

  if (validation.errorList.length) {
    req.session.data.errorList = validation.errorList
    req.session.data.errors = validation.errors

    return renderAddressBookEditPage(req, res, {
      manualAddress: validation.value,
      ...(canChangeUses ? { selectedAddressUses } : {})
    })
  }

  // The updated versions save the uses that were ticked, or keep all the entry's types
  // where they cannot be changed. Other versions keep the entry's main type.
  const addressTypes = canChangeUses
    ? selectedAddressUses
    : (hasUpdates ? entry.types : entry.type)

  updateAddressBookEntry(req.session.data, addressId, validation.value, addressTypes)
  req.session.data.errorList = null
  req.session.data.errors = null
  req.session.data.addressBookSuccessMessage = formatAddressBookUpdatedMessage(validation.value.nameOrOrganisation)

  return res.redirect(addressBookBasePath)
})

router.get('/address-book/:addressId/delete', (req, res) => {
  return renderDeleteAddressPage(req, res)
})

router.post('/address-book/:addressId/delete', (req, res) => {
  const addressId = (req.params.addressId || '').trim()
  const addressBookBasePath = getAddressBookBasePath(res)
  const returnPath = getSafeReturnPath(req.query.return, addressBookBasePath)
  const entry = findAddressBookEntry(addressId, req.session.data)

  if (entry) {
    deleteAddressBookEntry(req.session.data, entry.id)
    req.session.data.addressBookSuccessMessage = formatAddressBookDeletedMessage(entry.name)
  }

  return res.redirect(returnPath.startsWith(`${addressBookBasePath}/${addressId}`) ? addressBookBasePath : returnPath)
})

router.get('/address-book/:addressId', (req, res) => {
  isInferredAddressTypesDesign(req, res)

  return renderAddressBookViewPage(req, res)
})

router.get('/review-notification', (req, res) => {
  const submittedId = (req.query.submitted || '').trim()
  const reference = (req.query.reference || '').trim()
  const submittedNotification = getSubmittedNotificationById(req.session.data, submittedId)
  const isDr2 = isDesignRelease2SessionData(req.session.data)
  const dashboardBackLink = getDashboardBackLink(req.session.data)

  if (submittedId && !submittedNotification) {
    return res.redirect(isDr2 ? dashboardBackLink : '/')
  }

  if (isDr2 && (submittedId || reference)) {
    return renderReviewNotificationPage(req, res, {
      submittedId,
      reference
    })
  }

  if (submittedNotification) {
    let backLink = '/'

    if (isTestingSessionData(req.session.data)) {
      backLink = '/testing'
    } else if (isDr2) {
      backLink = dashboardBackLink
    }

    return renderReviewNotificationPage(req, res, {
      sessionData: submittedNotification.snapshot,
      readOnly: true,
      backLink
    })
  }

  ensurePrototypeNotificationReference(req.session.data)

  return renderReviewNotificationPage(req, res)
})

router.get('/notifications/delete', (req, res) => {
  return renderDeleteNotificationPage(req, res)
})

router.post('/notifications/delete', (req, res) => {
  const submittedId = (req.query.submitted || '').trim()
  const reference = (req.query.reference || '').trim()
  const reviewOptions = resolveDesignRelease2ReviewPageOptions(req, { submittedId, reference })
  const notificationReference = reviewOptions.pageHeader && reviewOptions.pageHeader.reference
    ? reviewOptions.pageHeader.reference
    : reference
  const currentReference = String(req.session.data.notificationReference || '').trim()
  const deletingCurrentJourney = Boolean(
    notificationReference && currentReference && notificationReference === currentReference
  )

  deleteNotification(req.session.data, {
    submittedId,
    reference: reference || notificationReference
  })

  if (deletingCurrentJourney) {
    resetNotificationJourneySession(req.session.data)
  }

  req.session.data.dashboardSuccessMessage = notificationReference
    ? `${notificationReference} has been deleted.`
    : 'Notification has been deleted.'

  return res.redirect(getDashboardBackLink(req.session.data))
})

router.post('/review-notification', (req, res) => {
  ensurePrototypeNotificationReference(req.session.data)

  if (isDesignRelease21TemplateCreate(req.session.data)) {
    return handleSaveTemplateFromHub(req, res)
  }

  if (!hasNotificationComplete(req.session.data)) {
    return renderReviewNotificationPage(req, res)
  }

  return res.redirect('/declaration')
})

router.get('/declaration', (req, res) => {
  ensurePrototypeNotificationReference(req.session.data)

  if (isDesignRelease21TemplateCreate(req.session.data)) {
    return res.redirect('/review-notification')
  }

  return renderDeclarationPage(req, res)
})

router.post('/declaration', (req, res) => {
  ensurePrototypeNotificationReference(req.session.data)

  if (isDesignRelease21TemplateCreate(req.session.data)) {
    return res.redirect('/review-notification')
  }

  const validation = validateDeclaration(req.body)

  if (validation.errorList.length) {
    req.session.data.errorList = validation.errorList
    req.session.data.errors = validation.errors

    return renderDeclarationPage(req, res, {
      declarationConfirmed: isCheckboxChecked(req.body.declarationConfirmed)
    })
  }

  req.session.data.errorList = null
  req.session.data.errors = null
  req.session.data.declarationConfirmedAt = formatDeclarationDate()
  req.session.data.conditionalSubmissionItems = getConditionalSubmissionItems(req.session.data)
  saveSubmittedNotification(req.session.data)

  return res.redirect('/notification-submitted')
})

router.get('/notification-submitted', (req, res) => {
  ensurePrototypeNotificationReference(req.session.data)

  if (isDesignRelease21TemplateCreate(req.session.data)) {
    return res.redirect('/review-notification')
  }

  if (!hasDeclarationConfirmed(req.session.data)) {
    return res.redirect('/declaration')
  }

  return renderNotificationSubmittedPage(req, res)
})

router.get('/upload-documents/:documentId/delete', (req, res) => {
  const returnQuery = getUploadDocumentsReturnQuery(req)
  const documentId = (req.params.documentId || '').trim()
  const document = ensureUploadedDocuments(req.session.data).find((item) => item.id === documentId)

  if (!document) {
    return res.redirect(`/upload-documents${returnQuery}`)
  }

  return res.render('delete-document', {
    pageName: 'Delete this document?',
    confirmText: 'This will remove the document from this notification.',
    summaryRows: [
      buildDeleteSummaryRow('Document reference', document.documentReference),
      buildDeleteSummaryRow('Document type', document.documentTypeLabel || getDocumentTypeLabel(document.documentType, req.session.data)),
      buildDeleteSummaryRow('Date of issue', document.dateOfIssue),
      buildDeleteSummaryRow('File', document.fileName)
    ],
    backLink: `/upload-documents${returnQuery}`,
    deleteAction: `/upload-documents/${encodeURIComponent(documentId)}/delete${returnQuery}`
  })
})

router.post('/upload-documents/:documentId/delete', (req, res) => {
  const returnQuery = getUploadDocumentsReturnQuery(req)

  removeUploadedDocument(req.session.data, (req.params.documentId || '').trim())
  resetUploadDocumentFormState(req.session.data)

  return res.redirect(`/upload-documents${returnQuery}`)
})

router.get('/upload-documents', (req, res) => {
  ensurePrototypeNotificationReference(req.session.data)

  if (isDesignRelease21TemplateCreate(req.session.data)) {
    return res.redirect('/notification-hub')
  }

  resetUploadDocumentFormState(req.session.data)

  return renderUploadDocumentsPage(req, res)
})

router.post('/upload-documents/virus-check/:documentId', (req, res) => {
  ensurePrototypeNotificationReference(req.session.data)

  const document = markUploadedDocumentVirusCheckPassed(req.session.data, req.params.documentId)

  return res.json({
    virusStatus: document ? document.virusStatus : null
  })
})

router.post('/upload-documents', (req, res) => {
  ensurePrototypeNotificationReference(req.session.data)

  if (isDesignRelease21TemplateCreate(req.session.data)) {
    return res.redirect('/notification-hub')
  }

  const action = (req.body.action || '').trim()
  const values = parseUploadDocumentBody(req.body)
  const returnQuery = getUploadDocumentsReturnQuery(req)

  if (action.startsWith('remove:')) {
    const documentId = action.slice('remove:'.length)

    removeUploadedDocument(req.session.data, documentId)
    resetUploadDocumentFormState(req.session.data)

    return res.redirect(`/upload-documents${returnQuery}`)
  }

  if (action === 'add-another') {
    const validation = validateUploadDocument(values, req.session.data)

    if (validation.errorList.length) {
      req.session.data.errorList = validation.errorList
      req.session.data.errors = validation.errors

      return renderUploadDocumentsPage(req, res, {
        formValues: values
      })
    }

    resetUploadDocumentFormState(req.session.data)
    addUploadedDocument(req.session.data, values)

    return res.redirect(`/upload-documents${returnQuery}`)
  }

  if (isJourneySoftSaveAction(getJourneyFormAction(req))) {
    const pendingSave = trySavePendingUploadDocument(req.session.data, req.body)

    if (pendingSave.errorList) {
      req.session.data.errorList = pendingSave.errorList
      req.session.data.errors = pendingSave.errors

      return renderUploadDocumentsPage(req, res, {
        formValues: pendingSave.values
      })
    }

    resetUploadDocumentFormState(req.session.data)

    return res.redirect(getJourneySaveRedirect(getJourneyFormAction(req), '/notification-hub', req.session.data))
  }

  if (action === 'continue') {
    // Soft validation: uploads are optional, but once a document type is chosen
    // all document fields must be completed before continuing.
    const pendingSave = trySavePendingUploadDocument(req.session.data, req.body)

    if (pendingSave.errorList) {
      req.session.data.errorList = pendingSave.errorList
      req.session.data.errors = pendingSave.errors

      return renderUploadDocumentsPage(req, res, {
        formValues: pendingSave.values
      })
    }

    resetUploadDocumentFormState(req.session.data)

    return res.redirect(getSectionContinueRedirect(
      req,
      getNextJourneyPath('/upload-documents', req.session.data)
    ))
  }

  resetUploadDocumentFormState(req.session.data)

  return res.redirect('/notification-hub')
})

router.post('/reason-for-import', (req, res) => {
  ensurePrototypeNotificationReference(req.session.data)

  if (redirectIfNoOrigin(req, res)) {
    return
  }

  const importReason = (req.body.importReason || '').trim()
  const internalMarketPurpose = (req.body.internalMarketPurpose || '').trim()
  const transhipmentDestinationCountry = (req.body.transhipmentDestinationCountry || '').trim()
  const transitExitBorderControlPost = (req.body.transitExitBorderControlPost || '').trim()
  const transitDestinationCountry = (req.body.transitDestinationCountry || '').trim()
  const temporaryAdmissionExitDate = (req.body.temporaryAdmissionExitDate || '').trim()
  const temporaryAdmissionPortOfExit = (req.body.temporaryAdmissionPortOfExit || '').trim()
  const allowedImportReasonValues = getImportReasonValuesForSession(req.session.data)
  const allowedInternalMarketPurposeValues = getInternalMarketPurposeValuesForSession(req.session.data)

  if (isJourneySoftSaveAction(getJourneyFormAction(req))) {
    if (allowedImportReasonValues.includes(importReason)) {
      req.session.data.importReason = importReason
      req.session.data.internalMarketPurpose = importReason === 'Internal market' &&
        allowedInternalMarketPurposeValues.includes(internalMarketPurpose)
        ? internalMarketPurpose
        : null
      req.session.data.transhipmentDestinationCountry = importReason === 'Transhipment or onward travel' &&
        countryLabels.includes(transhipmentDestinationCountry)
        ? transhipmentDestinationCountry
        : null
      req.session.data.transitExitBorderControlPost = importReason === 'Transit' &&
        isValidExitBorderControlPost(transitExitBorderControlPost)
        ? transitExitBorderControlPost
        : null
      req.session.data.transitDestinationCountry = importReason === 'Transit' &&
        countryLabels.includes(transitDestinationCountry)
        ? transitDestinationCountry
        : null
      req.session.data.temporaryAdmissionExitDate = importReason === 'Temporary admission horses' &&
        parseArrivalDisplayDate(temporaryAdmissionExitDate)
        ? temporaryAdmissionExitDate
        : null
      req.session.data.temporaryAdmissionPortOfExit = importReason === 'Temporary admission horses' &&
        isValidExitBorderControlPost(temporaryAdmissionPortOfExit)
        ? temporaryAdmissionPortOfExit
        : null
    }

    return res.redirect(getJourneySaveRedirect(getJourneyFormAction(req), '/notification-hub', req.session.data))
  }

  const selectedImportReason = allowedImportReasonValues.includes(importReason)
    ? importReason
    : null
  const selectedInternalMarketPurpose = selectedImportReason === 'Internal market'
    ? (internalMarketPurpose || null)
    : null

  req.session.data.importReason = selectedImportReason
  req.session.data.internalMarketPurpose = selectedInternalMarketPurpose
  req.session.data.transhipmentDestinationCountry = selectedImportReason === 'Transhipment or onward travel'
    ? (transhipmentDestinationCountry || null)
    : null
  req.session.data.transitExitBorderControlPost = selectedImportReason === 'Transit'
    ? (transitExitBorderControlPost || null)
    : null
  req.session.data.transitDestinationCountry = selectedImportReason === 'Transit'
    ? (transitDestinationCountry || null)
    : null
  req.session.data.temporaryAdmissionExitDate = selectedImportReason === 'Temporary admission horses'
    ? (temporaryAdmissionExitDate || null)
    : null
  req.session.data.temporaryAdmissionPortOfExit = selectedImportReason === 'Temporary admission horses'
    ? (temporaryAdmissionPortOfExit || null)
    : null

  if (isJourneySoftSaveAction(getJourneyFormAction(req))) {
    req.session.data.errorList = null
    req.session.data.errors = null
    return res.redirect(getJourneySaveRedirect(getJourneyFormAction(req), '/notification-hub', req.session.data))
  }

  const validation = applyJourneyValidation(req.session.data, validateImportReasonProceed({
    sessionData: req.session.data,
    importReason,
    internalMarketPurpose,
    transhipmentDestinationCountry,
    transitExitBorderControlPost,
    transitDestinationCountry,
    temporaryAdmissionExitDate,
    temporaryAdmissionPortOfExit
  }), {
    internalMarketPurpose,
    transhipmentDestinationCountry,
    transitExitBorderControlPost,
    transitDestinationCountry,
    temporaryAdmissionExitDate,
    temporaryAdmissionPortOfExit
  })

  if (validation.errorList.length) {
    req.session.data.errorList = validation.errorList
    req.session.data.errors = validation.errors

    return renderReasonForImportPage(req, res)
  }

  req.session.data.errorList = null
  req.session.data.errors = null

  return res.redirect(getSectionContinueRedirect(req, '/consignment-details'))
})

router.get('/animal-identification-details', (req, res) => {
  ensurePrototypeNotificationReference(req.session.data)

  if (redirectIfNoOrigin(req, res)) {
    return
  }

  if (redirectIfNoCommodity(req, res)) {
    return
  }

  if (redirectIfNoImportReason(req, res)) {
    return
  }

  if (redirectIfNoConsignmentDetails(req, res)) {
    return
  }

  return renderAnimalIdentificationDetailsPage(req, res)
})

router.post('/animal-identification-details', (req, res) => {
  ensurePrototypeNotificationReference(req.session.data)

  if (redirectIfNoOrigin(req, res)) {
    return
  }

  if (redirectIfNoCommodity(req, res)) {
    return
  }

  if (redirectIfNoImportReason(req, res)) {
    return
  }

  if (redirectIfNoConsignmentDetails(req, res)) {
    return
  }

  const action = (req.body.action || '').trim()

  if (action.startsWith('remove:')) {
    const separatorIndex = action.lastIndexOf(':')
    const removeIndex = Number(action.slice(separatorIndex + 1))
    const speciesId = action.slice('remove:'.length, separatorIndex)

    removeSavedAnimal(req.session.data, speciesId, removeIndex)
    req.session.data.errorList = null
    req.session.data.errors = null

    return res.redirect('/animal-identification-details')
  }

  if (action.startsWith('save:')) {
    const speciesId = action.slice('save:'.length)
    const panel = getSpeciesIdentificationState(req.session.data, speciesId)

    if (!panel || !panel.activeAnimal) {
      return res.redirect('/animal-identification-details')
    }

    const rawIdentifiers = req.body.identifiers &&
      typeof req.body.identifiers === 'object' &&
      req.body.identifiers[speciesId] &&
      typeof req.body.identifiers[speciesId] === 'object'
      ? req.body.identifiers[speciesId]
      : {}
    const { errors, errorList, values } = validateAnimalIdentifiers(
      panel.identifierFields,
      rawIdentifiers,
      speciesId
    )
    const missingIdentifierError = allowsBlankJourneyAnswers(req.session.data)
      ? null
      : getMissingIdentifierError(panel.identifierFields, values, speciesId)

    if (!errorList.length && missingIdentifierError) {
      errors[missingIdentifierError.key] = { text: missingIdentifierError.text }
      errorList.push({
        text: missingIdentifierError.text,
        href: `#${missingIdentifierError.key}`
      })
    }

    if (errorList.length) {
      req.session.data.errorList = errorList
      req.session.data.errors = errors

      return renderAnimalIdentificationDetailsPage(req, res, {
        errorSpeciesId: speciesId,
        identifierValues: values
      })
    }

    req.session.data.errorList = null
    req.session.data.errors = null

    if (!req.session.data.animalIdentifiers || typeof req.session.data.animalIdentifiers !== 'object') {
      req.session.data.animalIdentifiers = {}
    }

    if (!Array.isArray(req.session.data.animalIdentifiers[speciesId])) {
      req.session.data.animalIdentifiers[speciesId] = []
    }

    const saveIndex = panel.activeAnimal.animalNumber - 1
    const speciesSaved = req.session.data.animalIdentifiers[speciesId]

    if (speciesSaved.length === saveIndex) {
      speciesSaved.push(values)
    } else {
      speciesSaved[saveIndex] = values
    }

    return res.redirect('/animal-identification-details')
  }

  if (isJourneySoftSaveAction(getJourneyFormAction(req)) || action === 'continue') {
    const identifierSave = saveActiveAnimalIdentifiersFromBody(req.session.data, req.body, {
      onlySingleAnimalSpecies: true
    })

    if (identifierSave.errorList.length) {
      req.session.data.errorList = identifierSave.errorList
      req.session.data.errors = identifierSave.errors

      return renderAnimalIdentificationDetailsPage(req, res, {
        errorSpeciesId: identifierSave.firstErrorSpeciesId,
        identifierValues: identifierSave.firstErrorValues
      })
    }

    req.session.data.errorList = null
    req.session.data.errors = null

    if (isJourneySoftSaveAction(getJourneyFormAction(req))) {
      return res.redirect(getJourneySaveRedirect(getJourneyFormAction(req), '/notification-hub', req.session.data))
    }

    return res.redirect(getSectionContinueRedirect(
      req,
      getNextJourneyPath('/animal-identification-details', req.session.data)
    ))
  }

  return res.redirect('/animal-identification-details')
})

router.get('/arrival-details', (req, res) => {
  ensurePrototypeNotificationReference(req.session.data)

  if (redirectIfNoOrigin(req, res)) {
    return
  }

  if (!isFromHub(req) && redirectIfNoImportReason(req, res)) {
    return
  }

  return renderArrivalDetailsPage(req, res)
})

router.post('/arrival-details', (req, res) => {
  ensurePrototypeNotificationReference(req.session.data)

  if (redirectIfNoOrigin(req, res)) {
    return
  }

  if (!isFromHub(req) && redirectIfNoImportReason(req, res)) {
    return
  }

  const values = parseArrivalDetailsBody(req.body)
  const action = (req.body.action || '').trim()

  if (isJourneySoftSaveAction(getJourneyFormAction(req))) {
    saveArrivalDetailsToSession(req.session.data, values)
    req.session.data.errorList = null
    req.session.data.errors = null

    return res.redirect(getJourneySaveRedirect(getJourneyFormAction(req), '/notification-hub', req.session.data))
  }

  const validation = applyJourneyValidation(req.session.data, validateArrivalDetails(values), {
    meansOfTransport: values.meansOfTransport
  })

  if (validation.errorList.length) {
    req.session.data.errorList = validation.errorList
    req.session.data.errors = validation.errors
    saveArrivalDetailsToSession(req.session.data, values)

    return renderArrivalDetailsPage(req, res)
  }

  req.session.data.errorList = null
  req.session.data.errors = null
  saveArrivalDetailsToSession(req.session.data, values)

  return res.redirect(getSectionContinueRedirect(req, getArrivalDetailsContinuePath(req.session.data)))
})

router.get('/transit-countries', (req, res) => {
  ensurePrototypeNotificationReference(req.session.data)

  if (redirectIfNoOrigin(req, res)) {
    return
  }

  if (!isFromHub(req) && redirectIfNoImportReason(req, res)) {
    return
  }

  if (redirectIfNoArrivalDetails(req, res)) {
    return
  }

  if (redirectIfTransitCountriesNotRequired(req, res)) {
    return
  }

  return renderTransitCountriesPage(req, res)
})

router.post('/transit-countries', (req, res) => {
  ensurePrototypeNotificationReference(req.session.data)

  if (redirectIfNoOrigin(req, res)) {
    return
  }

  if (!isFromHub(req) && redirectIfNoImportReason(req, res)) {
    return
  }

  if (redirectIfNoArrivalDetails(req, res)) {
    return
  }

  if (redirectIfTransitCountriesNotRequired(req, res)) {
    return
  }

  const countries = parseTransitCountriesBody(req.body)
  const action = (req.body.action || '').trim()

  if (isJourneySoftSaveAction(getJourneyFormAction(req))) {
    saveTransitCountriesToSession(req.session.data, countries)
    req.session.data.errorList = null
    req.session.data.errors = null

    return res.redirect(getJourneySaveRedirect(getJourneyFormAction(req), '/notification-hub', req.session.data))
  }

  req.session.data.errorList = null
  req.session.data.errors = null
  saveTransitCountriesToSession(req.session.data, countries)

  return res.redirect(getSectionContinueRedirect(
    req,
    getNextJourneyPath('/transit-countries', req.session.data)
  ))
})

router.get('/contact-address-for-consignment', (req, res, next) => {
  if (isDesignRelease21SessionData(req.session.data)) {
    return res.redirect('/review-notification')
  }

  return next()
})

router.post('/contact-address-for-consignment', (req, res, next) => {
  if (isDesignRelease21SessionData(req.session.data)) {
    return res.redirect('/review-notification')
  }

  return next()
})

router.get('/contact-address-for-consignment', (req, res) => {
  if (omitsContactAddressQuestion(req.session.data)) {
    return res.redirect('/notification-hub')
  }

  ensurePrototypeNotificationReference(req.session.data)

  const successMessage = req.session.data.contactAddressSuccessMessage || null

  if (successMessage) {
    delete req.session.data.contactAddressSuccessMessage
  }

  return renderContactAddressPage(req, res, {
    successMessage
  })
})

router.get('/roles-and-addresses', (req, res) => {
  ensurePrototypeNotificationReference(req.session.data)

  return renderRolesAndAddressesPage(req, res)
})

router.get('/transport-details', (req, res) => {
  return res.redirect('/transporter')
})

router.get('/transporter', (req, res) => {
  ensurePrototypeNotificationReference(req.session.data)

  applyTransporterDesignChoice(req, res)

  const searchQuery = (req.query.search || '').trim()
  const wantsChange = String(req.query.change || '') === '1'

  if (isTransporterTypeFlow(req, res)) {
    const sessionData = req.session.data
    const hasSelection = Boolean(sessionData.transporter && sessionData.transporter.name)
    // Change goes back to the list the selected transporter came from
    const listType = normaliseTransporterListType(req.query.type) ||
      (wantsChange && hasSelection ? normaliseTransporterListType(sessionData.transporter.type) : '')
    const wantsTypeQuestion = String(req.query['change-type'] || '') === '1'

    if (!listType && (!hasSelection || wantsChange || wantsTypeQuestion)) {
      req.session.data.errorList = null
      req.session.data.errors = null

      return renderTransporterTypePage(req, res)
    }

    return renderTransporterPage(req, res, {
      searchQuery,
      transporterListType: listType,
      showTransporterTable: Boolean(listType),
      ...(listType ? { backLink: '/transporter?change-type=1' } : {})
    })
  }

  return renderTransporterPage(req, res, {
    searchQuery,
    // The updated versions show the selected transporter as a summary until the user chooses to change it
    showTransporterTable: wantsChange
  })
})

router.get('/transporter/add', (req, res) => {
  ensurePrototypeNotificationReference(req.session.data)

  return renderTransporterAddPage(req, res)
})

router.post('/transporter/add', (req, res) => {
  ensurePrototypeNotificationReference(req.session.data)

  const validation = validateTransporterType(req.body.transporterType)

  if (validation.errorList.length) {
    req.session.data.errorList = validation.errorList
    req.session.data.errors = validation.errors

    return renderTransporterAddPage(req, res, {
      selectedTransporterType: validation.value
    })
  }

  req.session.data.errorList = null
  req.session.data.errors = null
  req.session.data.transporterAddType = validation.value

  if (validation.value === 'private') {
    return res.redirect('/transporter/add/private')
  }

  if (validation.value === 'commercial') {
    return res.redirect('/transporter/add/commercial')
  }

  return res.redirect('/transporter')
})

router.get('/transporter/add/private', (req, res) => {
  ensurePrototypeNotificationReference(req.session.data)

  if (redirectIfTransporterAddTypeNot(req, res, 'private')) {
    return
  }

  return renderTransporterAddPrivatePage(req, res)
})

router.post('/transporter/add/private', (req, res) => {
  ensurePrototypeNotificationReference(req.session.data)

  if (redirectIfTransporterAddTypeNot(req, res, 'private')) {
    return
  }

  const action = (req.body.action || '').trim()
  const formValues = parseTransporterPrivateFormBody(req.body)

  if (action === 'cancel') {
    req.session.data.errorList = null
    req.session.data.errors = null
    req.session.data.transporterPrivateForm = null

    return res.redirect(getTransporterAddCancelRedirect(req, res))
  }

  // Postcode lookup steps: find address, select an address, or enter manually
  if (res.locals.isDesignRelease2Version) {
    const blankAddress = { addressLine1: '', addressLine2: '', townOrCity: '', county: '', postcode: '' }
    const lookupFormValues = { ...formValues, country: formValues.country || 'United Kingdom' }

    if (action === 'manual' || action === 'change') {
      req.session.data.errorList = null
      req.session.data.errors = null

      return renderTransporterAddPrivatePage(req, res, {
        formValues: { ...lookupFormValues, ...blankAddress },
        lookupStep: action === 'manual' ? 'details' : 'postcode'
      })
    }

    const postcodeLookupLocals = getAddAddressPostcodeLookupLocals(req, true)

    if (postcodeLookupLocals) {
      const chosenAddress = postcodeLookupLocals.manualAddress

      return renderTransporterAddPrivatePage(req, res, {
        lookupStep: postcodeLookupLocals.lookupStep,
        lookupPostcode: postcodeLookupLocals.lookupPostcode,
        lookupResultItems: postcodeLookupLocals.lookupResultItems || [],
        formValues: chosenAddress
          ? {
              ...lookupFormValues,
              addressLine1: chosenAddress.addressLine1 || '',
              addressLine2: chosenAddress.addressLine2 || '',
              townOrCity: chosenAddress.townOrCity || '',
              county: chosenAddress.county || '',
              postcode: postcodeLookupLocals.lookupPostcode,
              country: 'United Kingdom'
            }
          : { ...lookupFormValues, ...blankAddress }
      })
    }
  }

  const validation = validateTransporterPrivateForm(formValues)

  if (validation.errorList.length) {
    req.session.data.errorList = validation.errorList
    req.session.data.errors = validation.errors
    req.session.data.transporterPrivateForm = validation.value

    return renderTransporterAddPrivatePage(req, res, {
      formValues: validation.value,
      lookupStep: 'details'
    })
  }

  req.session.data.errorList = null
  req.session.data.errors = null
  req.session.data.transporterPrivateForm = null

  const { redirectTo } = saveAddedTransporter(
    req.session.data,
    buildPrivateTransporterFromForm(validation.value),
    { addressBookPath: getAddressBookBasePath(res) }
  )

  return res.redirect(redirectTo)
})

router.get('/transporter/add/commercial', (req, res) => {
  ensurePrototypeNotificationReference(req.session.data)

  if (redirectIfTransporterAddTypeNot(req, res, 'commercial')) {
    return
  }

  // Arriving by a link (including the Back links between steps) starts clean
  if (res.locals.isDesignRelease2Version) {
    req.session.data.errorList = null
    req.session.data.errors = null
  }

  return renderTransporterAddCommercialPage(req, res)
})

router.post('/transporter/add/commercial', (req, res) => {
  ensurePrototypeNotificationReference(req.session.data)

  if (redirectIfTransporterAddTypeNot(req, res, 'commercial')) {
    return
  }

  const action = (req.body.action || '').trim()
  const formValues = parseTransporterCommercialFormBody(req.body)

  if (action === 'cancel') {
    req.session.data.errorList = null
    req.session.data.errors = null
    req.session.data.transporterCommercialForm = null

    return res.redirect(getTransporterAddCancelRedirect(req, res))
  }

  // Steps: transporter details, find address, select an address, or enter manually
  if (res.locals.isDesignRelease2Version) {
    // Keep what has been entered so far, so Back links and later steps have it
    req.session.data.transporterCommercialForm = formValues

    if (action === 'transporter-continue') {
      const transporterValidation = validateTransporterCommercialForm(formValues)
      const transporterFields = ['transporterCommercialAuthorisationNumber']
      const transporterErrors = {}

      transporterFields.forEach((field) => {
        if (transporterValidation.errors[field]) {
          transporterErrors[field] = transporterValidation.errors[field]
        }
      })

      const transporterErrorList = transporterValidation.errorList.filter((error) =>
        Object.values(transporterErrors).some((fieldError) => fieldError.text === error.text)
      )

      req.session.data.errorList = transporterErrorList.length ? transporterErrorList : null
      req.session.data.errors = transporterErrorList.length ? transporterErrors : null

      return renderTransporterAddCommercialPage(req, res, {
        formValues,
        lookupStep: transporterErrorList.length ? 'transporter' : 'postcode'
      })
    }

    if (action === 'manual' || action === 'change') {
      req.session.data.errorList = null
      req.session.data.errors = null

      return renderTransporterAddCommercialPage(req, res, {
        formValues: action === 'manual'
          ? { ...formValues, addressLine1: '', addressLine2: '', townOrCity: '', county: '', postcode: '' }
          : formValues,
        lookupStep: action === 'manual' ? 'details' : 'postcode',
        selectedLookupAddressId: ''
      })
    }

    // Design release 2.1: commercial transporters can only be added from Northern Ireland
    const lookupPostcodeEntered = String(req.body.addressPostcode || '').trim()

    if (
      isTransporterTypeFlow(req, res) &&
      action === 'find' &&
      lookupPostcodeEntered &&
      (!isUkPostcode(lookupPostcodeEntered) || !/^bt/i.test(lookupPostcodeEntered))
    ) {
      const text = 'Enter a full Northern Ireland postcode, like BT1 5GS'

      req.session.data.errorList = [{ text, href: '#address-postcode' }]
      req.session.data.errors = { addressPostcode: { text } }

      return renderTransporterAddCommercialPage(req, res, {
        lookupStep: 'postcode',
        lookupPostcode: lookupPostcodeEntered,
        formValues
      })
    }

    const postcodeLookupLocals = getAddAddressPostcodeLookupLocals(
      req,
      true,
      addressBookLookupAddresses.northernIrelandAddresses
    )

    if (postcodeLookupLocals) {
      const chosenAddress = postcodeLookupLocals.manualAddress

      return renderTransporterAddCommercialPage(req, res, {
        lookupStep: postcodeLookupLocals.lookupStep,
        lookupPostcode: postcodeLookupLocals.lookupPostcode,
        lookupResultItems: postcodeLookupLocals.lookupResultItems || [],
        selectedLookupAddressId: postcodeLookupLocals.selectedLookupAddressId || '',
        formValues: chosenAddress
          ? {
              ...formValues,
              name: (req.body.transporterCommercialName || '').trim() || chosenAddress.nameOrOrganisation || '',
              addressLine1: chosenAddress.addressLine1 || '',
              addressLine2: chosenAddress.addressLine2 || '',
              townOrCity: chosenAddress.townOrCity || '',
              county: chosenAddress.county || '',
              postcode: postcodeLookupLocals.lookupPostcode
            }
          : {
              ...formValues,
              name: (req.body.transporterCommercialName || '').trim(),
              addressLine1: '',
              addressLine2: '',
              townOrCity: '',
              county: '',
              postcode: ''
            }
      })
    }
  }

  const validation = validateTransporterCommercialForm(formValues)

  if (validation.errorList.length) {
    req.session.data.errorList = validation.errorList
    req.session.data.errors = validation.errors
    req.session.data.transporterCommercialForm = validation.value

    const hasTransporterStepErrors = Boolean(validation.errors.transporterCommercialAuthorisationNumber)

    return renderTransporterAddCommercialPage(req, res, {
      formValues: validation.value,
      lookupStep: hasTransporterStepErrors ? 'transporter' : 'details',
      showManualAddress: true,
      addressLookup: formValues.addressLookup || '',
      selectedLookupAddressId: formValues.lookupAddressId || ''
    })
  }

  req.session.data.errorList = null
  req.session.data.errors = null
  req.session.data.transporterCommercialForm = null

  const { redirectTo } = saveAddedTransporter(
    req.session.data,
    buildCommercialTransporterFromForm(validation.value),
    { addressBookPath: getAddressBookBasePath(res) }
  )

  return res.redirect(redirectTo)
})

// Transporter redesign: Northern Ireland transporters can be changed or deleted
router.get('/transporter/:transporterId/edit', (req, res) => {
  const transporter = getManageableTransporter(req, res)

  if (!transporter) {
    return res.redirect('/transporter')
  }

  req.session.data.errorList = null
  req.session.data.errors = null

  return renderTransporterEditPage(req, res, transporter)
})

router.post('/transporter/:transporterId/edit', (req, res) => {
  const transporter = getManageableTransporter(req, res)

  if (!transporter) {
    return res.redirect('/transporter')
  }

  const sessionData = req.session.data
  const form = parseTransporterEditFormBody(req.body)
  const isPrivate = normaliseTransporterListType(transporter.type) === 'private'
  const validation = validateTransporterEditForm(form, isPrivate)

  if (validation.errorList.length) {
    sessionData.errorList = validation.errorList
    sessionData.errors = validation.errors

    return renderTransporterEditPage(req, res, transporter, { formValues: form })
  }

  const addressForm = {
    ...form,
    postcode: isUkPostcode(form.postcode) ? formatUkPostcode(form.postcode) : form.postcode,
    country: isPrivate
      ? ((transporter.details || {}).country || 'United Kingdom')
      : COMMERCIAL_TRANSPORTER_COUNTRY
  }
  const changes = {
    name: form.name,
    address: [form.addressLine1, form.addressLine2, form.townOrCity, form.county, addressForm.postcode]
      .filter(Boolean)
      .join(', '),
    approvalNumber: isPrivate ? transporter.approvalNumber : form.authorisationNumber,
    telephone: form.phone,
    email: form.email,
    details: buildTransporterAddressDetails(addressForm)
  }

  sessionData.transporterEdits = { ...(sessionData.transporterEdits || {}), [transporter.id]: changes }
  sessionData.errorList = null
  sessionData.errors = null

  // Keep the notification in step if this is the selected transporter
  if (sessionData.transporterId === transporter.id) {
    syncTransporterSession(sessionData, { ...transporter, ...changes })
  }

  sessionData.transporterSuccessMessage = `${form.name} updated.`

  return res.redirect(getTransporterListPath(transporter))
})

router.get('/transporter/:transporterId/delete', (req, res) => {
  const transporter = getManageableTransporter(req, res)

  if (!transporter) {
    return res.redirect('/transporter')
  }

  return res.render('transporter-delete', {
    backLink: getTransporterListPath(transporter),
    isPrivate: normaliseTransporterListType(transporter.type) === 'private',
    formAction: `/transporter/${encodeURIComponent(transporter.id)}/delete`,
    transporter,
    notificationReference: req.session.data.notificationReference || PROTOTYPE_NOTIFICATION_REFERENCE,
    data: req.session.data
  })
})

router.post('/transporter/:transporterId/delete', (req, res) => {
  const transporter = getManageableTransporter(req, res)

  if (!transporter) {
    return res.redirect('/transporter')
  }

  const sessionData = req.session.data

  sessionData.deletedTransporterIds = [...(sessionData.deletedTransporterIds || []), transporter.id]

  if (sessionData.transporterId === transporter.id) {
    sessionData.transporterId = null
    sessionData.transporter = null
  }

  sessionData.transporterSuccessMessage = `${transporter.name} deleted.`

  return res.redirect(getTransporterListPath(transporter))
})

router.post('/transporter', (req, res) => {
  ensurePrototypeNotificationReference(req.session.data)

  const transporterId = (req.body.transporterId || '').trim()
  const searchQuery = (req.body.search || '').trim()
  const action = (req.body.action || '').trim()
  const transporter = getTransporterById(transporterId, req.session.data)

  // The updated versions let the user clear the selected transporter
  if (action === 'remove-transporter' && hasJourneyUpdates(req.session.data)) {
    req.session.data.transporterId = null
    req.session.data.transporter = null
    req.session.data.errorList = null
    req.session.data.errors = null

    return res.redirect('/transporter')
  }

  // Design release 2.1: the type question leads to the list for that type
  if (
    isTransporterTypeFlow(req, res) &&
    req.body.transporterStep === 'type' &&
    !isJourneySoftSaveAction(getJourneyFormAction(req))
  ) {
    const listType = normaliseTransporterListType(req.body.transporterType)

    if (listType) {
      req.session.data.errorList = null
      req.session.data.errors = null

      return res.redirect(`/transporter?type=${listType}`)
    }

    // Templates can leave the transporter blank
    if (!isCreatingTemplateJourney(req.session.data) && !isEditingTemplateFromReview(req.session.data)) {
      req.session.data.errorList = [{ text: 'Select a transporter type', href: '#transporter-type' }]
      req.session.data.errors = { transporterType: { text: 'Select a transporter type' } }

      return renderTransporterTypePage(req, res)
    }
  }

  if (isJourneySoftSaveAction(getJourneyFormAction(req))) {
    if (transporter) {
      syncTransporterSession(req.session.data, transporter)
    }

    req.session.data.errorList = null
    req.session.data.errors = null

    return res.redirect(getJourneySaveRedirect(getJourneyFormAction(req), '/notification-hub', req.session.data))
  }

  if (!transporter) {
    req.session.data.errorList = null
    req.session.data.errors = null

    return res.redirect(getSectionContinueRedirect(
      req,
      getNextJourneyPath('/transporter', req.session.data)
    ))
  }

  req.session.data.errorList = null
  req.session.data.errors = null
  syncTransporterSession(req.session.data, transporter)

  return res.redirect(getSectionContinueRedirect(
    req,
    getNextJourneyPath('/transporter', req.session.data)
  ))
})

router.get('/cph-number', (req, res) => {
  ensurePrototypeNotificationReference(req.session.data)

  if (!isConsignmentAddressSectionActive(req.session.data, 'cph')) {
    return res.redirect('/roles-and-addresses')
  }

  return renderCphNumberPage(req, res)
})

router.post('/cph-number', (req, res) => {
  ensurePrototypeNotificationReference(req.session.data)

  if (!isConsignmentAddressSectionActive(req.session.data, 'cph')) {
    return res.redirect('/roles-and-addresses')
  }

  const validation = applyJourneyValidation(req.session.data, validateCphNumber(parseCphNumberBody(req.body)))

  if (validation.errorList.length) {
    req.session.data.errorList = validation.errorList
    req.session.data.errors = validation.errors

    return renderCphNumberPage(req, res, {
      cphNumber: validation.value,
      cphNumberParts: validation.parts
    })
  }

  req.session.data.errorList = null
  req.session.data.errors = null
  req.session.data.cphNumber = validation.value

  if (isJourneySoftSaveAction(getJourneyFormAction(req))) {
    return res.redirect(getJourneySaveRedirect(getJourneyFormAction(req), '/roles-and-addresses', req.session.data))
  }

  return res.redirect('/roles-and-addresses')
})

router.get('/permanent-address', (req, res) => {
  ensurePrototypeNotificationReference(req.session.data)

  if (!isConsignmentAddressSectionActive(req.session.data, 'permanent-address')) {
    return res.redirect('/roles-and-addresses')
  }

  req.session.data.permanentAddressSameAsDestination = 'no'
  req.session.data.permanentAddress = null
  req.session.data.permanentAddressId = null
  req.session.data.permanentAddressSummary = null

  return res.redirect('/permanent-address/select')
})

router.post('/permanent-address', (req, res) => {
  ensurePrototypeNotificationReference(req.session.data)

  if (!isConsignmentAddressSectionActive(req.session.data, 'permanent-address')) {
    return res.redirect('/roles-and-addresses')
  }

  req.session.data.permanentAddressSameAsDestination = 'no'
  req.session.data.permanentAddress = null
  req.session.data.permanentAddressId = null
  req.session.data.permanentAddressSummary = null
  req.session.data.errorList = null
  req.session.data.errors = null

  return res.redirect('/permanent-address/select')
})

router.get('/permanent-address/select', (req, res) => {
  ensurePrototypeNotificationReference(req.session.data)

  if (!isConsignmentAddressSectionActive(req.session.data, 'permanent-address')) {
    return res.redirect('/roles-and-addresses')
  }

  return renderPermanentAddressAnimalsPage(req, res)
})

router.post('/permanent-address/select', (req, res) => {
  ensurePrototypeNotificationReference(req.session.data)

  if (!isConsignmentAddressSectionActive(req.session.data, 'permanent-address')) {
    return res.redirect('/roles-and-addresses')
  }

  const action = (req.body.action || '').trim()
  const choices = parsePermanentAddressChoices(req.body)
  const addressDetails = parsePermanentAddressDetails(req.body)
  const validation = applyJourneyValidation(
    req.session.data,
    validatePermanentAddressAnimalsForm(choices, req.session.data, addressDetails)
  )

  if (validation.errorList.length) {
    req.session.data.errorList = validation.errorList
    req.session.data.errors = validation.errors

    return renderPermanentAddressAnimalsPage(req, res, {
      submittedChoices: validation.choices,
      submittedAddressDetails: validation.addressDetails,
      errors: validation.errors
    })
  }

  req.session.data.errorList = null
  req.session.data.errors = null

  const animals = buildPermanentAddressAnimalList(req.session.data)

  animals.forEach((animal) => {
    const choice = validation.choices[animal.key]

    if (!choice) {
      return
    }

    if (choice === 'same-as-pod') {
      copyAddressToPermanentAnimalEntry(
        req.session.data,
        animal.key,
        req.session.data.placeOfDestinationAddress,
        'same-as-pod'
      )
      return
    }

    if (choice !== 'new-address') {
      return
    }

    const form = validation.addressDetails[animal.key] || getEmptyPermanentAddressFormValues()

    copyAddressToPermanentAnimalEntry(
      req.session.data,
      animal.key,
      buildAddressFromPermanentAddressForm(form),
      'new-address'
    )
  })

  syncPermanentAddressSummary(req.session.data)

  if (isJourneySoftSaveAction(getJourneyFormAction(req))) {
    return res.redirect(getJourneySaveRedirect(getJourneyFormAction(req), '/notification-hub', req.session.data))
  }

  return res.redirect('/roles-and-addresses')
})

router.get('/permanent-address/enter-address', (req, res) => {
  return res.redirect('/permanent-address/select')
})

router.post('/permanent-address/enter-address', (req, res) => {
  return res.redirect('/permanent-address/select')
})

consignmentAddressSections
  .filter((section) => section.selectable)
  .forEach((section) => {
    router.get(`${section.path}/add-address`, (req, res) => handleConsignmentAddAddressGet(section, req, res))
    router.post(`${section.path}/add-address`, (req, res) => handleConsignmentAddAddressPost(section, req, res))
  })

consignmentAddressSections
  .filter((section) => section.selectable)
  .forEach((section) => {
    router.get(section.path, handleConsignmentAddressSelectGet)
    router.post(section.path, handleConsignmentAddressSelectPost)
  })

router.post('/roles-and-addresses', (req, res) => {
  ensurePrototypeNotificationReference(req.session.data)

  const action = (req.body.action || '').trim()

  if (action.startsWith('same-as-place-of-origin:')) {
    const sectionId = action.split(':')[1]
    copyPlaceOfOriginAddressToSection(req.session.data, sectionId)

    return res.redirect('/roles-and-addresses')
  }

  if (action.startsWith('same-as-consignee:')) {
    const sectionId = action.split(':')[1]
    copyConsigneeAddressToSection(req.session.data, sectionId)

    return res.redirect('/roles-and-addresses')
  }

  if (action.startsWith('remove-address:')) {
    const sectionId = action.split(':')[1]
    removeConsignmentAddressFromSection(req.session.data, sectionId)

    return res.redirect('/roles-and-addresses')
  }

  req.session.data.errorList = null
  req.session.data.errors = null

  if (isJourneySoftSaveAction(getJourneyFormAction(req))) {
    return res.redirect(getJourneySaveRedirect(getJourneyFormAction(req), '/notification-hub', req.session.data))
  }

  return res.redirect(getSectionContinueRedirect(
    req,
    getNextJourneyPath('/roles-and-addresses', req.session.data)
  ))
})

router.post('/contact-address-for-consignment', (req, res) => {
  if (omitsContactAddressQuestion(req.session.data)) {
    return res.redirect('/notification-hub')
  }

  ensurePrototypeNotificationReference(req.session.data)

  const addressId = (req.body.contactAddressId || '').trim()
  const validation = validateContactAddress(addressId, req.session.data)

  if (validation.errorList.length) {
    req.session.data.errorList = validation.errorList
    req.session.data.errors = validation.errors

    return renderContactAddressPage(req, res, {
      selectedAddressId: addressId
    })
  }

  syncContactAddressSession(req.session.data, validation.address)
  req.session.data.errorList = null
  req.session.data.errors = null

  const action = getJourneyFormAction(req)

  if (isJourneySoftSaveAction(action)) {
    return res.redirect(getJourneySaveRedirect(action, '/notification-hub', req.session.data))
  }

  if (action === 'continue') {
    return res.redirect(getNextJourneyPath('/contact-address-for-consignment', req.session.data))
  }

  if (isFromHub(req)) {
    return res.redirect('/notification-hub')
  }

  if (isFromReview(req)) {
    return res.redirect('/review-notification')
  }

  return res.redirect(getNextJourneyPath('/contact-address-for-consignment', req.session.data))
})

router.post('/intro/sign-in', function (req, res) {
  return res.redirect('/design-release-2.1')
})

// Spike: registered office addresses for a postcode, from the Companies House
// files that `npm run build:postcode-addresses` writes.
const { lookupPostcode } = require('../lib/heroku/lifted/utils/postcode-address-lookup')

const POSTCODE_ERRORS = {
  missing: 'Enter a postcode',
  invalid: 'Enter a full UK postcode, like BB4 4AA'
}

router.get('/postcode-lookup', async function (req, res, next) {
  if (req.query.postcode === undefined) return res.render('postcode-lookup')

  try {
    const lookup = await lookupPostcode(req.query.postcode)

    return res.render('postcode-lookup', {
      postcodeInput: String(req.query.postcode),
      postcodeError: POSTCODE_ERRORS[lookup.status],
      lookup
    })
  } catch (error) {
    return next(error)
  }
})

// Finding an address takes two pages in front of a UK address form: the user
// enters a postcode on the first, picks one of the registered office addresses
// there from a list on the second, and the form opens with it filled in.
//
// `route` is the first page's route. `urls(res)` gives the links: `page` (the
// first page as the browser sees it), `back` and `manual`. `guard` redirects
// and returns true when the pages do not apply. `onChosen` sends the user on
// with the address they picked.
function mountFindAddress ({ route, urls, guard, onChosen }) {
  const postcodeQuery = (postcode) => `findAddressPostcode=${encodeURIComponent(postcode)}`

  function renderPostcodePage (req, res, { postcodeInput = '', postcodeError = null } = {}) {
    const links = urls(res)

    return res.render('find-address', {
      pageHeading: links.heading,
      formAction: links.page,
      backLink: links.back,
      manualHref: links.manual,
      cancelHref: links.cancel,
      cancelText: links.cancelText,
      postcodeInput,
      postcodeError,
      errorList: postcodeError ? [{ text: postcodeError, href: '#postcode' }] : null
    })
  }

  function renderSelectPage (req, res, postcode, { addressError = null } = {}) {
    const links = urls(res)
    const addresses = getPostcodeLookupAddresses(postcode)
    const shown = formatPostcode(postcode)

    return res.render('find-address-select', {
      formAction: `${links.page}/select`,
      backLink: `${links.page}?${postcodeQuery(shown)}`,
      changeHref: `${links.page}?${postcodeQuery(shown)}`,
      manualHref: links.manual,
      cancelHref: links.cancel,
      cancelText: links.cancelText,
      postcode: shown,
      addressCount: addresses.length,
      addressError,
      errorList: addressError ? [{ text: addressError, href: '#address-id' }] : null,
      addressItems: [
        { value: '', text: `${addresses.length} ${addresses.length === 1 ? 'address' : 'addresses'} found` },
        ...addresses.map((address) => ({
          value: address.id,
          text: address.label,
          selected: address.id === req.body?.foundAddressId
        }))
      ]
    })
  }

  // The postcode the select page is for, or null when it is not a full one.
  function selectedPostcode (req) {
    const raw = req.method === 'POST' ? req.body.findAddressPostcode : req.query.findAddressPostcode
    const postcode = normalisePostcode(raw)

    return postcode && isFullPostcode(postcode) ? postcode : null
  }

  router.get(route, (req, res) => {
    if (guard(req, res)) return

    return renderPostcodePage(req, res, { postcodeInput: req.query.findAddressPostcode || '' })
  })

  router.post(route, (req, res) => {
    if (guard(req, res)) return

    const rawPostcode = req.body.findAddressPostcode || ''
    const postcode = normalisePostcode(rawPostcode)

    if (!postcode || !isFullPostcode(postcode)) {
      return renderPostcodePage(req, res, {
        postcodeInput: rawPostcode,
        postcodeError: postcode ? POSTCODE_ERRORS.invalid : POSTCODE_ERRORS.missing
      })
    }

    return res.redirect(`${urls(res).page}/select?${postcodeQuery(formatPostcode(postcode))}`)
  })

  router.get(`${route}/select`, (req, res) => {
    if (guard(req, res)) return

    const postcode = selectedPostcode(req)
    if (!postcode) return res.redirect(urls(res).page)

    return renderSelectPage(req, res, postcode)
  })

  router.post(`${route}/select`, (req, res) => {
    if (guard(req, res)) return

    const postcode = selectedPostcode(req)
    if (!postcode) return res.redirect(urls(res).page)

    const found = getPostcodeLookupAddressById(req.body.foundAddressId)
    if (!found) return renderSelectPage(req, res, postcode, { addressError: 'Select an address' })

    return onChosen(req, res, found)
  })
}

mountFindAddress({
  route: '/address-book/add/find-address',
  urls: (res) => {
    const addressBookBasePath = getAddressBookBasePath(res)

    return {
      page: `${addressBookBasePath}/add/find-address`,
      back: `${addressBookBasePath}/add`,
      manual: `${addressBookBasePath}/add/lookup?manual=true`,
      cancel: addressBookBasePath,
      cancelText: 'Cancel and return to address book'
    }
  },
  guard: (req, res) => {
    if (res.locals.isDesignRelease2Version && addressBookCategoryUsesLookup(req.session.data.addressBookAddressCategory)) {
      return false
    }

    res.redirect(`${getAddressBookBasePath(res)}/add`)
    return true
  },
  onChosen: (req, res, found) => {
    req.session.data.errorList = null
    req.session.data.errors = null
    req.session.data.addressBookLookupAddressId = found.id
    req.session.data.addressBookLookup = found.label
    req.session.data.addressBookManualAddress = null

    return res.redirect(`${getAddressBookBasePath(res)}/add/lookup`)
  }
})

consignmentAddressSections
  .filter((section) => section.selectable && consignmentAddAddressUsesLookup(section.id))
  .forEach((section) => {
    mountFindAddress({
      route: `${section.path}/find-address`,
      urls: () => ({
        heading: getConsignmentAddAddressHeading(section.id),
        page: `${section.path}/find-address`,
        back: section.path,
        manual: `${section.path}/add-address?manual=true`,
        cancel: '/notification-hub',
        cancelText: 'Cancel and return to hub'
      }),
      guard: (req, res) => {
        if (isDesignRelease21SessionData(req.session.data)) return false

        res.redirect(`/address-book/add?from=${section.id}`)
        return true
      },
      onChosen: (req, res, found) => {
        return res.redirect(`${section.path}/add-address?foundAddressId=${encodeURIComponent(found.id)}`)
      }
    })
  })

const { mountTestingVersion } = require('../lib/heroku/lifted/testing-version')
const { mountTesting3Version } = require('../lib/heroku/lifted/testing3-version')
const { mountTesting4Version } = require('../lib/heroku/lifted/testing4-version')
const { mountDesignRelease21Version } = require('../lib/heroku/lifted/design-release-2.1-version')
const { mountEntryVersion } = require('../lib/heroku/lifted/entry-version')
const { mountCrossJourneyVersion } = require('../lib/heroku/lifted/cross-journey-version')
const { mountDesignRelease1BuiltVersion } = require('../lib/heroku/lifted/design-release-1-built-version')

// Mount the longer /testing* paths before /testing so Express does not treat them as that route
mountTesting4Version(govukPrototypeKit, router)
mountTesting3Version(govukPrototypeKit, router)
mountTestingVersion(govukPrototypeKit, router)
mountDesignRelease21Version(govukPrototypeKit, router)
mountEntryVersion(govukPrototypeKit, router)
mountCrossJourneyVersion(govukPrototypeKit, router)
mountDesignRelease1BuiltVersion(govukPrototypeKit, router)

module.exports = Object.assign(govukPrototypeKit.mount, {
  ENTRY_TYPES,
  ENTRY_TYPE_COOKIE,
  ENTRY_HIDE_NOTICE_COOKIE,
  ENTRY_SERVICE_UPDATES_COOKIE,
  ENTRY_HIDDEN_SERVICE_UPDATES_COOKIE,
  ENTRY_SERVICE_UPDATES,
  readCookie,
  applyEntryType,
  getEntryChooseNoticeLocals,
  getHiddenEntryServiceUpdateIds,
  paginateEntryServiceUpdates
})
