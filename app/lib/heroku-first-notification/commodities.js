const realData = require('../converted-heroku/real-data')
const { readHerokuOnlyData } = require('../converted-heroku/heroku-only-data')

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

const speciesIdsOf = (value) => {
  if (Array.isArray(value)) {
    return value.filter(Boolean)
  }
  try {
    const parsed = JSON.parse(String(value ?? ''))
    return Array.isArray(parsed) ? parsed.filter(Boolean) : []
  } catch {
    return []
  }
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

const speciesSortLabelOf = (commodity, species) =>
  `${species.commonName || commodity.name} (${species.label})`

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

const chosenSpeciesIds = (data) => speciesIdsOf(data.selectedSpecies)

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
 * Stores the chosen species in the session, with the commodity selections
 * and the primary commodity they give. Species the commodities do not have
 * are left out.
 */
function chooseSpecies(data, speciesIds) {
  const validSpeciesIds = knownSpeciesIdsOf(speciesIds)
  data.selectedSpecies = validSpeciesIds
  data.commoditySelections = validSpeciesIds.map(selectionRecordOf)
  storePrimaryCommodity(data)
}

const speciesRowOf = (commodity, speciesId) => {
  const { species } = speciesMatchOf(speciesId)
  return {
    commodityId: commodity.id,
    speciesId,
    code: commodity.code,
    name: species.commonName || commodity.name,
    removeBy: 'species'
  }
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
    heading: `${commodity.name} (${commodity.code})`,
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
    console.warn(
      'Journey %s page %s: nothing chosen matches %s to remove, carrying on as save and continue',
      ctx.journey.id,
      ctx.page.id,
      unknownId
    )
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
  console.warn(
    'Journey %s page %s: %s was the last commodity removed, back to what are you importing',
    journey.id,
    page.id,
    removedId
  )
  return { redirect: `${journey.basePath}/what-are-you-importing` }
}

module.exports = {
  COMMON_NAMES_URL,
  liveCommodities,
  speciesIdsOf,
  knownSpeciesIdsOf,
  commoditySearchData,
  searchSelectionsOf,
  chooseSpecies,
  hasChosenCommodity,
  chosenSpeciesIds,
  consignmentRows,
  consignmentGroups,
  requestedRemoval,
  applyRemoval
}
