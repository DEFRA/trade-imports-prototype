const realData = require('./real-data')
const { readHerokuOnlyData } = require('./heroku-only-data')
const { addressOfPage } = require('./journey-pages')
const {
  searchesLiveAnimals,
  searchesGerminalProducts
} = require('./notification-types')
const { isWholeNumberOfAtLeastOne, listOf } = require('./posted-values')

const OTHER_LIVE_MAMMALS_CODE = '01061900'
const COMMON_NAMES_URL = '/public/converted-heroku/common-names-live.json'

let mergedCommodities
let mergedGerminalCommodities

const byName = (a, b) =>
  a.name.localeCompare(b.name, 'en', { sensitivity: 'base' })

const withPackagingFlag = (commodity) => ({
  ...commodity,
  asksForPackages: readHerokuOnlyData(
    'commodities-asking-for-packages'
  ).includes(commodity.id)
})

/**
 * The live animal commodities: Heroku's rows with the species of the newest
 * live animals snapshot, each saying whether it asks for a number of
 * packages. With `withAddedLiveRows` the game bird and poultry rows Heroku
 * adds to the live search follow them.
 */
function liveCommodities({ withAddedLiveRows = false } = {}) {
  mergedCommodities ??= realData.liveAnimalCommodities({
    rows: readHerokuOnlyData('live-commodity-rows')
      .map(withPackagingFlag)
      .sort(byName),
    shapeAddedRow: withPackagingFlag
  })
  return withAddedLiveRows
    ? [...mergedCommodities, ...addedLiveCommodities()]
    : mergedCommodities
}

const addedLiveCommodities = () =>
  readHerokuOnlyData('added-live-commodity-rows').map(withPackagingFlag)

const germinalProductCommodity = (commodity) => ({
  ...commodity,
  isGerminalProduct: true,
  asksForPackages: false
})

/**
 * The germinal product commodities: Heroku's rows with the commodity groups
 * of the newest germinal products snapshot.
 */
function germinalCommodities() {
  mergedGerminalCommodities ??= realData.germinalCommodities({
    rows: readHerokuOnlyData('germinal-commodity-rows')
      .map(germinalProductCommodity)
      .sort(byName),
    shapeAddedRow: germinalProductCommodity
  })
  return mergedGerminalCommodities
}

const knownCommodities = () => [
  ...liveCommodities({ withAddedLiveRows: true }),
  ...germinalCommodities()
]

function searchableCommodities(notificationType, { withAddedLiveRows }) {
  if (searchesGerminalProducts(notificationType)) {
    return germinalCommodities()
  }
  return searchesLiveAnimals(notificationType)
    ? liveCommodities({ withAddedLiveRows })
    : []
}

/**
 * The address of the common names list a notification of the type searches,
 * or an empty string when the type has none.
 */
const commonNamesUrlOf = (notificationType) =>
  searchesLiveAnimals(notificationType) ? COMMON_NAMES_URL : ''

const commodityById = (commodityId) =>
  knownCommodities().find((commodity) => commodity.id === commodityId)

function speciesMatchOf(speciesId) {
  for (const commodity of knownCommodities()) {
    const species = commodity.species.find((item) => item.id === speciesId)
    if (species) {
      return { commodity, species }
    }
  }
  return undefined
}

/**
 * The name a chosen species goes by: its common name, else its commodity's
 * name.
 */
const commonNameOf = ({ commodity, species }) =>
  species.commonName || commodity.name

/**
 * A chosen species' common name, else its commodity's name, followed by its
 * Latin name in brackets: "Domestic dog (Canis familiaris)".
 */
const commonAndLatinNameOf = (match) =>
  `${commonNameOf(match)} (${match.species.label})`

const searchableSpeciesOf = ({ id, label, commonName, searchTerms }) => ({
  id,
  label,
  ...(commonName && { commonName }),
  ...(searchTerms && { searchTerms })
})

/**
 * The commodities a notification of the type searches, with their species, as
 * the commodity search reads them: germinal products for a germinal products
 * notification, live animals for a live animals notification or none, and no
 * commodity for any other type. With `withAddedLiveRows` the live search holds
 * Heroku's added game bird and poultry rows too.
 */
function commoditySearchData(
  notificationType,
  { withAddedLiveRows = false } = {}
) {
  return searchableCommodities(notificationType, { withAddedLiveRows })
    .slice()
    .sort(byName)
    .map((commodity) => ({
      id: commodity.id,
      name: commodity.name,
      code: commodity.code,
      ...(commodity.searchTerms && { searchTerms: commodity.searchTerms }),
      ...(commodity.tariffCodes && { codes: commodity.tariffCodes }),
      species: commodity.species
        .slice()
        .sort((a, b) =>
          commonAndLatinNameOf({ commodity, species: a }).localeCompare(
            commonAndLatinNameOf({ commodity, species: b }),
            'en',
            { sensitivity: 'base' }
          )
        )
        .map(searchableSpeciesOf)
    }))
}

const chosenSpeciesIds = (data) =>
  listOf(data.selectedSpecies, 'selectedSpecies')

const commoditiesOfChosenSpecies = (data) => {
  const commodities = []
  for (const speciesId of chosenSpeciesIds(data)) {
    const { commodity } = speciesMatchOf(speciesId) ?? {}
    if (commodity && !commodities.includes(commodity)) {
      commodities.push(commodity)
    }
  }
  return commodities
}

const hasChosenCommodity = (data) => chosenSpeciesIds(data).length > 0

const searchSelectionsOf = (data) =>
  chosenSpeciesIds(data).map((speciesId) => `species:${speciesId}`)

const selectionRecordOf = (speciesId) => {
  const { commodity } = speciesMatchOf(speciesId)
  return {
    type: 'species',
    commodityId: commodity.id,
    commodityCode: commodity.code,
    speciesId
  }
}

function storePrimaryCommodity(data) {
  const commodities = commoditiesOfChosenSpecies(data)
  const [primary] = commodities
  Object.assign(data, {
    commodityId: primary?.id ?? null,
    commodityCode: primary?.code ?? null,
    commodityName: primary?.name ?? null
  })
  const allOtherLiveMammals = commodities.every(
    ({ code }) => code === OTHER_LIVE_MAMMALS_CODE
  )
  if (commodities.length && allOtherLiveMammals) {
    data.unweanedAnimals = null
  }
}

const knownSpeciesIdsOf = (speciesIds) =>
  speciesIds.filter((speciesId) => speciesMatchOf(speciesId))

/**
 * The ids of the fields that identify one animal of the commodity: the fields
 * of its commodity code, else the fields of the commodity itself.
 */
const identifierFieldIdsOf = (commodity) =>
  readHerokuOnlyData('identifier-fields-by-commodity-code')[commodity.code] ??
  readHerokuOnlyData('identifier-fields-by-commodity')[commodity.id] ??
  []

const IDENTIFIER_GROUP = 'identifier'

const identificationFieldDefinitions = () =>
  readHerokuOnlyData('identification-field-definitions')

const fieldSetOf = ({ commodity, species }) => {
  const { fieldSets, fieldSetOfSpeciesId, fieldSetOfCommodityId } =
    identificationFieldDefinitions()
  return fieldSets[
    fieldSetOfSpeciesId[species.id] ??
      fieldSetOfCommodityId[commodity.id] ??
      'default'
  ]
}

const identifierFieldOf = (
  { id, type, options, group },
  countsAsIdentifier
) => ({
  id,
  type,
  options,
  group,
  countsAsIdentifier
})

/**
 * How the animals of a chosen species are identified: `perAnimal` says whether
 * each animal has its own details, and `fields` lists the fields to fill in,
 * each with its `type` (text unless set), its `options` and whether it
 * `countsAsIdentifier`, so that one such field is enough. With
 * `identificationByFieldSet`, a live animal commodity is identified by the
 * field set of its species or commodity; otherwise by the fields of its
 * commodity code, every one of which is required.
 */
function identificationOf(match, { identificationByFieldSet = false } = {}) {
  if (identificationByFieldSet && !match.commodity.isGerminalProduct) {
    const { perAnimal, fields } = fieldSetOf(match)
    const hasIdentifier = fields.some(({ group }) => group === IDENTIFIER_GROUP)
    return {
      perAnimal,
      fields: fields.map((field) =>
        identifierFieldOf(
          field,
          hasIdentifier
            ? field.group === IDENTIFIER_GROUP
            : field.id === 'description'
        )
      )
    }
  }
  const { fieldSets, fieldSetOfCommodityId } = identificationFieldDefinitions()
  const defined = fieldSets[fieldSetOfCommodityId[match.commodity.id]]?.fields
  return {
    perAnimal: true,
    fields: identifierFieldIdsOf(match.commodity).map((fieldId) =>
      identifierFieldOf(
        defined?.find(({ id }) => id === fieldId) ?? { id: fieldId },
        false
      )
    )
  }
}

const needsIdentification = (match, options) =>
  identificationOf(match, options).fields.length > 0

const hasGerminalProductsOnly = (data) => {
  const commodities = commoditiesOfChosenSpecies(data)
  return (
    commodities.length > 0 &&
    commodities.every(({ isGerminalProduct }) => isGerminalProduct)
  )
}

const needsAnimalIdentification = (data, options) =>
  chosenSpeciesIds(data)
    .map(speciesMatchOf)
    .filter(Boolean)
    .some((match) => needsIdentification(match, options))

/**
 * Whether a chosen commodity asks whether the consignment holds unweaned
 * animals.
 */
const asksAboutUnweanedAnimals = (data) =>
  commoditiesOfChosenSpecies(data).some((commodity) =>
    readHerokuOnlyData('commodities-asking-about-unweaned-animals').includes(
      commodity.id
    )
  )

/**
 * The ids of the chosen species whose commodity asks for a permanent address.
 */
const speciesAskingForPermanentAddress = (data) =>
  chosenSpeciesIds(data).filter((speciesId) =>
    readHerokuOnlyData('commodities-asking-for-permanent-address').includes(
      speciesMatchOf(speciesId)?.commodity.id
    )
  )

/**
 * Records the session's notification type as the type its chosen species
 * were chosen for, and removes the record when no species is chosen.
 */
function recordTypeOfChosenSpecies(data) {
  if (chosenSpeciesIds(data).length > 0) {
    data.speciesChosenForType = data.notificationType
  } else {
    delete data.speciesChosenForType
  }
}

/**
 * The notification type the session's chosen species were chosen for, when
 * one is recorded.
 */
const typeOfChosenSpecies = (data) => data.speciesChosenForType

/**
 * Stores the chosen species in the session, with the commodity selections,
 * the primary commodity they give, whether a chosen commodity needs animal
 * identification details and the notification type they were chosen for.
 * Species the commodities do not have are left out.
 */
function chooseSpecies(data, speciesIds, identificationOptions) {
  const validSpeciesIds = knownSpeciesIdsOf(speciesIds)
  data.selectedSpecies = validSpeciesIds
  data.commoditySelections = validSpeciesIds.map(selectionRecordOf)
  storePrimaryCommodity(data)
  data.needsAnimalIdentification = needsAnimalIdentification(
    data,
    identificationOptions
  )
  data.germinalProductsOnly = hasGerminalProductsOnly(data)
  recordTypeOfChosenSpecies(data)
}

const speciesRowOf = (commodity, speciesId) => {
  const { species } = speciesMatchOf(speciesId)
  return {
    commodityId: commodity.id,
    speciesId,
    code: commodity.code,
    name: commonNameOf({ commodity, species }),
    removeBy: 'species'
  }
}

/**
 * The commodities chosen as code and name: each commodity once, and the other
 * live mammals once for each chosen species, named by its common name.
 */
function chosenCommoditiesOf(data) {
  const seenCommodityIds = new Set()
  return chosenSpeciesIds(data).flatMap((speciesId) => {
    const match = speciesMatchOf(speciesId)
    if (!match) {
      return []
    }
    const { commodity } = match
    if (commodity.code === OTHER_LIVE_MAMMALS_CODE) {
      return [{ code: commodity.code, name: commonNameOf(match) }]
    }
    if (seenCommodityIds.has(commodity.id)) {
      return []
    }
    seenCommodityIds.add(commodity.id)
    return [{ code: commodity.code, name: commodity.name }]
  })
}

function speciesNameOf({ commodity, species }, { speciesWithCommonName }) {
  const commonName = String(species.commonName ?? '').trim()
  const repeatsAName = [commodity.name, species.label].some(
    (text) =>
      String(text ?? '')
        .trim()
        .toLowerCase() === commonName.toLowerCase()
  )
  return speciesWithCommonName && commonName && !repeatsAName
    ? commonAndLatinNameOf({ commodity, species: { ...species, commonName } })
    : species.label
}

/**
 * One row for each chosen commodity, or each chosen species of the other
 * live mammals, with what its Remove button removes. With
 * `speciesWithCommonName` each row names its commodity and lists the names of
 * its species.
 */
function consignmentRows(data, { speciesWithCommonName = false } = {}) {
  const speciesNamesOf = (speciesIds) =>
    speciesIds.map((speciesId) =>
      speciesNameOf(speciesMatchOf(speciesId), { speciesWithCommonName })
    )
  return commoditiesOfChosenSpecies(data).flatMap((commodity) => {
    const speciesIds = chosenSpeciesIds(data).filter(
      (speciesId) => speciesMatchOf(speciesId)?.commodity === commodity
    )
    if (commodity.code === OTHER_LIVE_MAMMALS_CODE) {
      return speciesIds.map((speciesId) => ({
        ...speciesRowOf(commodity, speciesId),
        ...(speciesWithCommonName && {
          name: commodity.name,
          species: speciesNamesOf([speciesId])
        })
      }))
    }
    return [
      {
        commodityId: commodity.id,
        speciesId: null,
        code: commodity.code,
        name: commodity.name,
        ...(speciesWithCommonName && { species: speciesNamesOf(speciesIds) }),
        removeBy: 'commodity'
      }
    ]
  })
}

const commodityGroupHeadingOf = (commodity) =>
  `${commodity.name} (${commodity.code})`

const numberOfAnimalsOfSpecies = (data, speciesId) =>
  Number(data.numberOfAnimals?.[speciesId]) || 0

/**
 * The number of animals a consignment row stands for: its species' number, or
 * the sum over its commodity's chosen species.
 */
function numberOfAnimalsOf(data, row) {
  const speciesIds = row.speciesId
    ? [row.speciesId]
    : chosenSpeciesIds(data).filter(
        (speciesId) =>
          speciesMatchOf(speciesId)?.commodity.id === row.commodityId
      )
  return speciesIds.reduce(
    (total, speciesId) => total + numberOfAnimalsOfSpecies(data, speciesId),
    0
  )
}

const sumWholeNumbersForChosenSpecies = (data, answersBySpecies) =>
  chosenSpeciesIds(data).reduce((total, speciesId) => {
    const answer = answersBySpecies?.[speciesId]
    return isWholeNumberOfAtLeastOne(answer) ? total + Number(answer) : total
  }, 0)

/**
 * The animals of the chosen species, counting a species' number only when it
 * is a whole number of 1 or more.
 */
const totalNumberOfAnimals = (data) =>
  sumWholeNumbersForChosenSpecies(data, data.numberOfAnimals)

/**
 * The packages of the chosen species, counting a species' number only when it
 * is a whole number of 1 or more.
 */
const totalNumberOfPackages = (data) =>
  sumWholeNumbersForChosenSpecies(data, data.numberOfPackages)

/**
 * The germinal product units or pieces of the chosen species, counting a
 * species' quantity only when it is a whole number of 1 or more.
 */
const totalGerminalQuantity = (data) =>
  sumWholeNumbersForChosenSpecies(data, data.germinalQuantity)

/**
 * The germinal product packages of the chosen species, counting a species'
 * number only when it is a whole number of 1 or more.
 */
const totalGerminalPackages = (data) =>
  sumWholeNumbersForChosenSpecies(data, data.germinalPackages)

const answerOf = (answersBySpecies, speciesId) =>
  answersBySpecies?.[speciesId] == null
    ? ''
    : String(answersBySpecies[speciesId])

/**
 * The commodities chosen, each with an entry for each of its chosen species
 * holding the answers given so far and whether it asks for a number of
 * packages.
 */
function consignmentGroups(
  data,
  answers = data,
  { speciesWithCommonName = false } = {}
) {
  return commoditiesOfChosenSpecies(data).map((commodity) => ({
    commodityId: commodity.id,
    heading: commodityGroupHeadingOf(commodity),
    speciesEntries: chosenSpeciesIds(data)
      .filter((speciesId) => speciesMatchOf(speciesId)?.commodity === commodity)
      .map((speciesId) => ({
        speciesId,
        speciesName: speciesNameOf(speciesMatchOf(speciesId), {
          speciesWithCommonName
        }),
        numberOfAnimals: answerOf(answers.numberOfAnimals, speciesId),
        numberOfPackages: answerOf(answers.numberOfPackages, speciesId),
        germinalQuantity: answerOf(answers.germinalQuantity, speciesId),
        germinalPackages: answerOf(answers.germinalPackages, speciesId),
        asksForPackages: commodity.asksForPackages
      }))
  }))
}

function requestedRemoval(ctx) {
  const commodityId = String(ctx.body.removeCommodity ?? '').trim()
  const speciesId = String(ctx.body.removeSpecies ?? '').trim()
  const unknownId =
    (commodityId && !commodityById(commodityId) && commodityId) ||
    (speciesId && !chosenSpeciesIds(ctx.data).includes(speciesId) && speciesId)
  if (unknownId) {
    console.warn('Unknown removal ignored, carried on as save and continue', {
      journeyId: ctx.journey.id,
      pageId: ctx.page.id,
      removalId: unknownId
    })
    return undefined
  }
  if (commodityId) {
    return { commodityId }
  }
  return speciesId ? { speciesId } : undefined
}

const withoutAnswersFor = (answersBySpecies, speciesIds) =>
  Object.fromEntries(
    Object.entries(answersBySpecies ?? {}).filter(
      ([speciesId]) => !speciesIds.includes(speciesId)
    )
  )

function removeSpeciesIds(data, speciesIds, identificationOptions) {
  const remaining = chosenSpeciesIds(data).filter(
    (speciesId) => !speciesIds.includes(speciesId)
  )
  chooseSpecies(data, remaining, identificationOptions)
  data.numberOfAnimals = withoutAnswersFor(data.numberOfAnimals, speciesIds)
  data.numberOfPackages = withoutAnswersFor(data.numberOfPackages, speciesIds)
  data.germinalQuantity = withoutAnswersFor(data.germinalQuantity, speciesIds)
}

const speciesIdsOfCommodity = (data, commodityId) =>
  chosenSpeciesIds(data).filter(
    (speciesId) => speciesMatchOf(speciesId)?.commodity.id === commodityId
  )

/**
 * Removes the requested commodity, or species, with its answers, and says
 * where to go next: back to the page, or to what are you importing when none
 * is left.
 */
function applyRemoval(ctx, removal, identificationOptions) {
  const { data, journey, page } = ctx
  const removedId = removal.commodityId ?? removal.speciesId
  removeSpeciesIds(
    data,
    removal.commodityId
      ? speciesIdsOfCommodity(data, removal.commodityId)
      : [removal.speciesId],
    identificationOptions
  )
  if (hasChosenCommodity(data)) {
    return { redirect: page.path }
  }
  console.warn('Last commodity removed, back to what are you importing', {
    journeyId: journey.id,
    pageId: page.id,
    removedId
  })
  return { redirect: addressOfPage(journey, 'what-are-you-importing') }
}

module.exports = {
  OTHER_LIVE_MAMMALS_CODE,
  liveCommodities,
  germinalCommodities,
  commonNamesUrlOf,
  knownSpeciesIdsOf,
  commoditySearchData,
  searchSelectionsOf,
  chooseSpecies,
  recordTypeOfChosenSpecies,
  typeOfChosenSpecies,
  hasChosenCommodity,
  chosenSpeciesIds,
  speciesMatchOf,
  hasGerminalProductsOnly,
  commonNameOf,
  commonAndLatinNameOf,
  chosenCommoditiesOf,
  identifierFieldIdsOf,
  identificationOf,
  speciesNameOf,
  needsIdentification,
  needsAnimalIdentification,
  totalNumberOfAnimals,
  totalNumberOfPackages,
  totalGerminalQuantity,
  totalGerminalPackages,
  numberOfAnimalsOfSpecies,
  asksAboutUnweanedAnimals,
  speciesAskingForPermanentAddress,
  commodityGroupHeadingOf,
  numberOfAnimalsOf,
  consignmentRows,
  consignmentGroups,
  requestedRemoval,
  applyRemoval
}
