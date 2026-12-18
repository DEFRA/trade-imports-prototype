const realData = require('../converted-heroku/real-data')
const { readHerokuOnlyData } = require('../converted-heroku/heroku-only-data')
const { addressOfPage } = require('../converted-heroku/journey-pages')
const {
  isWholeNumberOfAtLeastOne,
  listOf
} = require('../converted-heroku/posted-values')

const OTHER_LIVE_MAMMALS_CODE = '01061900'
const COMMON_NAMES_URL = '/public/converted-heroku/common-names-live.json'

let mergedCommodities

const byName = (a, b) =>
  a.name.localeCompare(b.name, 'en', { sensitivity: 'base' })

const withPackagingFlag = (commodity) => ({
  ...commodity,
  asksForPackages: readHerokuOnlyData(
    'commodities-asking-for-packages'
  ).includes(commodity.id)
})

/**
 * The live animal commodities this journey searches and lists: Heroku's rows
 * with the species of the newest live animals snapshot, each saying whether
 * it asks for a number of packages.
 */
function liveCommodities() {
  mergedCommodities ??= realData.liveAnimalCommodities({
    rows: readHerokuOnlyData('live-commodity-rows')
      .map(withPackagingFlag)
      .sort(byName),
    shapeAddedRow: withPackagingFlag
  })
  return mergedCommodities
}

const commodityById = (commodityId) =>
  liveCommodities().find((commodity) => commodity.id === commodityId)

function speciesMatchOf(speciesId) {
  for (const commodity of liveCommodities()) {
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

const speciesSortLabelOf = (commodity, species) =>
  `${commonNameOf({ commodity, species })} (${species.label})`

const searchableSpeciesOf = ({ id, label, commonName, searchTerms }) => ({
  id,
  label,
  ...(commonName && { commonName }),
  ...(searchTerms && { searchTerms })
})

/**
 * The commodities, with their species, as the commodity search reads them.
 */
function commoditySearchData() {
  return liveCommodities()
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
          speciesSortLabelOf(commodity, a).localeCompare(
            speciesSortLabelOf(commodity, b),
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

const needsIdentification = (commodity) =>
  identifierFieldIdsOf(commodity).length > 0

const needsAnimalIdentification = (data) =>
  commoditiesOfChosenSpecies(data).some(needsIdentification)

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
 * Stores the chosen species in the session, with the commodity selections,
 * the primary commodity they give and whether a chosen commodity needs animal
 * identification details. Species the commodities do not have are left out.
 */
function chooseSpecies(data, speciesIds) {
  const validSpeciesIds = knownSpeciesIdsOf(speciesIds)
  data.selectedSpecies = validSpeciesIds
  data.commoditySelections = validSpeciesIds.map(selectionRecordOf)
  storePrimaryCommodity(data)
  data.needsAnimalIdentification = needsAnimalIdentification(data)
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

/**
 * One row for each chosen commodity, or each chosen species of the other
 * live mammals, with what its Remove button removes.
 */
function consignmentRows(data) {
  return commoditiesOfChosenSpecies(data).flatMap((commodity) => {
    const speciesIds = chosenSpeciesIds(data).filter(
      (speciesId) => speciesMatchOf(speciesId)?.commodity === commodity
    )
    if (commodity.code === OTHER_LIVE_MAMMALS_CODE) {
      return speciesIds.map((speciesId) => speciesRowOf(commodity, speciesId))
    }
    return [
      {
        commodityId: commodity.id,
        speciesId: null,
        code: commodity.code,
        name: commodity.name,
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

const answerOf = (answersBySpecies, speciesId) =>
  answersBySpecies?.[speciesId] == null
    ? ''
    : String(answersBySpecies[speciesId])

/**
 * The commodities chosen, each with an entry for each of its chosen species
 * holding the answers given so far and whether it asks for a number of
 * packages.
 */
function consignmentGroups(data, answers = data) {
  return commoditiesOfChosenSpecies(data).map((commodity) => ({
    commodityId: commodity.id,
    heading: commodityGroupHeadingOf(commodity),
    speciesEntries: chosenSpeciesIds(data)
      .filter((speciesId) => speciesMatchOf(speciesId)?.commodity === commodity)
      .map((speciesId) => ({
        speciesId,
        speciesName: speciesMatchOf(speciesId).species.label,
        numberOfAnimals: answerOf(answers.numberOfAnimals, speciesId),
        numberOfPackages: answerOf(answers.numberOfPackages, speciesId),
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

function removeSpeciesIds(data, speciesIds) {
  const remaining = chosenSpeciesIds(data).filter(
    (speciesId) => !speciesIds.includes(speciesId)
  )
  chooseSpecies(data, remaining)
  data.numberOfAnimals = withoutAnswersFor(data.numberOfAnimals, speciesIds)
  data.numberOfPackages = withoutAnswersFor(data.numberOfPackages, speciesIds)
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
function applyRemoval(ctx, removal) {
  const { data, journey, page } = ctx
  const removedId = removal.commodityId ?? removal.speciesId
  removeSpeciesIds(
    data,
    removal.commodityId
      ? speciesIdsOfCommodity(data, removal.commodityId)
      : [removal.speciesId]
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
  COMMON_NAMES_URL,
  OTHER_LIVE_MAMMALS_CODE,
  liveCommodities,
  knownSpeciesIdsOf,
  commoditySearchData,
  searchSelectionsOf,
  chooseSpecies,
  hasChosenCommodity,
  chosenSpeciesIds,
  speciesMatchOf,
  commonNameOf,
  chosenCommoditiesOf,
  identifierFieldIdsOf,
  needsIdentification,
  needsAnimalIdentification,
  totalNumberOfAnimals,
  totalNumberOfPackages,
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
