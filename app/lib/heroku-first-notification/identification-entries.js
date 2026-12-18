const commodities = require('./commodities')
const { trimmed } = require('./posted-values')

const entriesOf = (data, speciesId) => data.animalIdentifiers?.[speciesId] ?? []

const isComplete = (entry, fieldIds) =>
  fieldIds.every((fieldId) => trimmed(entry?.[fieldId]) !== '')

function speciesWithIdentifierFields(data) {
  return commodities
    .chosenSpeciesIds(data)
    .map((speciesId) => ({
      speciesId,
      ...commodities.speciesMatchOf(speciesId)
    }))
    .filter(
      ({ commodity }) => commodity && commodities.needsIdentification(commodity)
    )
    .map(({ speciesId, commodity, species }) => ({
      speciesId,
      commodity,
      speciesLabel: species.label,
      fieldIds: commodities.identifierFieldIdsOf(commodity),
      total: commodities.numberOfAnimalsOfSpecies(data, speciesId)
    }))
}

const speciesToIdentify = (data) =>
  speciesWithIdentifierFields(data).filter(({ total }) => total > 0)

const incompleteIndexesOf = (data, { speciesId, fieldIds, total }) =>
  Array.from({ length: total }, (_, index) => index).filter(
    (index) => !isComplete(entriesOf(data, speciesId)[index], fieldIds)
  )

const filled = (template, values) =>
  Object.entries(values).reduce(
    (text, [name, value]) => text.replace(`{${name}}`, value),
    template
  )

function savedAnimalsOf(data, species, fields) {
  return entriesOf(data, species.speciesId)
    .map((entry, index) => ({
      index,
      entry,
      label: `${species.speciesLabel} ${index + 1}`
    }))
    .filter(({ entry }) => isComplete(entry, species.fieldIds))
    .map(({ index, entry, label }) => ({
      index,
      label,
      identifierValues: fields.map(({ id }) => ({
        id,
        value: entry[id] ?? ''
      }))
    }))
}

function panelOf(data, species, words) {
  const fields = species.fieldIds.map((id) => ({
    id,
    label: words.identifierFields[id]
  }))
  const incompleteIndexes = incompleteIndexesOf(data, species)
  const [activeIndex] = incompleteIndexes
  const hasSeveralAnimals = species.total > 1
  return {
    speciesId: species.speciesId,
    speciesLabel: species.speciesLabel,
    identifierFields: fields,
    isComplete: activeIndex === undefined,
    activeAnimal:
      activeIndex === undefined
        ? null
        : {
            headingText: filled(words.activeEntryHeading, {
              speciesName: species.speciesLabel,
              number: activeIndex + 1,
              total: species.total
            }),
            identifierValues:
              entriesOf(data, species.speciesId)[activeIndex] ?? {}
          },
    showSaveButton: hasSeveralAnimals,
    saveButtonText:
      incompleteIndexes.length === 1
        ? words.saveAndFinish
        : words.saveAndAddAnother,
    savedAnimals: savedAnimalsOf(data, species, fields)
  }
}

/**
 * The chosen commodities that need animal identification details, each with
 * a panel for each of its species: the fields to fill in for the first animal
 * not yet complete, and the animals already saved.
 */
function identificationGroups(data, words) {
  const groups = new Map()
  for (const species of speciesToIdentify(data)) {
    const { commodity } = species
    if (!groups.has(commodity.id)) {
      groups.set(commodity.id, {
        commodityId: commodity.id,
        heading: commodities.commodityGroupHeadingOf(commodity),
        speciesPanels: []
      })
    }
    groups.get(commodity.id).speciesPanels.push(panelOf(data, species, words))
  }
  return [...groups.values()]
}

const postedIdentifierOf = (body, speciesId, fieldId) =>
  body.identifiers?.[speciesId]?.[fieldId] ??
  body[`identifiers[${speciesId}][${fieldId}]`]

function saveNextEntry(data, body, species) {
  const [activeIndex] = incompleteIndexesOf(data, species)
  if (activeIndex === undefined) {
    return
  }
  const entry = Object.fromEntries(
    species.fieldIds.map((fieldId) => [
      fieldId,
      trimmed(postedIdentifierOf(body, species.speciesId, fieldId))
    ])
  )
  data.animalIdentifiers ??= {}
  data.animalIdentifiers[species.speciesId] ??= []
  data.animalIdentifiers[species.speciesId][activeIndex] = entry
}

/**
 * Saves the posted fields as the next animal of the species not yet complete.
 */
function saveEntryOf(data, body, speciesId) {
  const species = speciesToIdentify(data).find(
    (candidate) => candidate.speciesId === speciesId
  )
  if (species) {
    saveNextEntry(data, body, species)
  }
}

/**
 * Saves the posted fields as the next animal of every species that has only
 * one animal.
 */
function saveEntriesOfSingleAnimalSpecies(data, body) {
  speciesToIdentify(data)
    .filter(({ total }) => total === 1)
    .forEach((species) => saveNextEntry(data, body, species))
}

/**
 * Drops one saved animal of a species.
 */
function removeEntryOf(data, speciesId, index) {
  const entries = data.animalIdentifiers?.[speciesId]
  if (!Array.isArray(entries) || !entries[index]) {
    return
  }
  entries.splice(index, 1)
  if (entries.length === 0) {
    delete data.animalIdentifiers[speciesId]
  }
}

const hasCompleteEntry = (data, { speciesId, fieldIds }) =>
  entriesOf(data, speciesId).some((entry) => isComplete(entry, fieldIds))

const requiresIdentifierMinimum = (data) =>
  commodities.chosenSpeciesIds(data).length > 1 &&
  speciesWithIdentifierFields(data).length > 0

/**
 * Whether the notification has the minimum identification: when several
 * species are chosen and one needs identification, at least one complete
 * entry for each species that does.
 */
const meetsIdentifierMinimum = (data) =>
  !requiresIdentifierMinimum(data) ||
  speciesWithIdentifierFields(data).every((species) =>
    hasCompleteEntry(data, species)
  )

/**
 * Whether every animal of every species that needs identification has a
 * complete entry.
 */
const isIdentificationComplete = (data) =>
  speciesWithIdentifierFields(data).every(
    (species) =>
      species.total > 0 && incompleteIndexesOf(data, species).length === 0
  )

/**
 * One card for each chosen species that needs identification: its saved
 * animals, and whether the minimum identification is required and missing.
 */
function identificationCards(data, words) {
  const isMinimumRequired = requiresIdentifierMinimum(data)
  return speciesWithIdentifierFields(data).map((species) => {
    const fields = species.fieldIds.map((id) => ({
      id,
      label: words.identifierFields[id]
    }))
    return {
      speciesId: species.speciesId,
      speciesLabel: species.speciesLabel,
      total: species.total,
      fields,
      savedAnimals: savedAnimalsOf(data, species, fields),
      isMinimumMissing: isMinimumRequired && !hasCompleteEntry(data, species)
    }
  })
}

module.exports = {
  meetsIdentifierMinimum,
  isIdentificationComplete,
  identificationCards,
  identificationGroups,
  saveEntryOf,
  saveEntriesOfSingleAnimalSpecies,
  removeEntryOf
}
