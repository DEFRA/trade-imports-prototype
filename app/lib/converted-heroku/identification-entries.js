const commodities = require('./commodities')
const { filled } = require('./filled-text')
const { trimmed } = require('./posted-values')

const DATE_PARTS = ['day', 'month', 'year']

/**
 * A field that identifies an animal of the commodity, as the page shows it: a
 * text field, a date field or a select field with its options.
 */
function identifierFieldOf({ id, type = 'text', options }, words) {
  const label = words.identifierFields[id]
  return {
    id,
    label,
    kind: type,
    ...(type === 'date' && { hint: words.dateHint, dateParts: DATE_PARTS }),
    ...(type === 'select' && {
      options,
      selectPrompt: filled(words.selectPrompt, {
        fieldLabel: String(label).toLowerCase()
      })
    })
  }
}

const identifierFieldsOf = ({ fields }, words) =>
  fields.map((field) => identifierFieldOf(field, words))

const entriesOf = (data, speciesId) => data.animalIdentifiers?.[speciesId] ?? []

const isFilled = (entry, { id }) => trimmed(entry?.[id]) !== ''

const isComplete = (entry, fields) => {
  const identifiers = fields.filter(
    ({ countsAsIdentifier }) => countsAsIdentifier
  )
  return identifiers.length
    ? identifiers.some((field) => isFilled(entry, field))
    : fields.every((field) => isFilled(entry, field))
}

const entryCountOf = ({ perAnimal }, numberOfAnimals) =>
  perAnimal ? numberOfAnimals : Math.min(numberOfAnimals, 1)

function speciesWithIdentifierFields(data, options) {
  return commodities
    .chosenSpeciesIds(data)
    .map((speciesId) => ({
      speciesId,
      match: commodities.speciesMatchOf(speciesId)
    }))
    .filter(
      ({ match }) => match && commodities.needsIdentification(match, options)
    )
    .map(({ speciesId, match }) => {
      const identification = commodities.identificationOf(match, options)
      return {
        speciesId,
        commodity: match.commodity,
        speciesLabel: commodities.speciesNameOf(match, {
          speciesWithCommonName: options?.speciesWithCommonName
        }),
        perAnimal: identification.perAnimal,
        fields: identification.fields,
        total: entryCountOf(
          identification,
          commodities.numberOfAnimalsOfSpecies(data, speciesId)
        )
      }
    })
}

const speciesToIdentify = (data, options) =>
  speciesWithIdentifierFields(data, options).filter(({ total }) => total > 0)

const incompleteIndexesOf = (data, { speciesId, fields, total }) =>
  Array.from({ length: total }, (_, index) => index).filter(
    (index) => !isComplete(entriesOf(data, speciesId)[index], fields)
  )

function savedAnimalsOf(data, species, fields) {
  return entriesOf(data, species.speciesId)
    .map((entry, index) => ({
      index,
      entry,
      label: `${species.speciesLabel} ${index + 1}`
    }))
    .filter(({ entry }) => isComplete(entry, species.fields))
    .map(({ index, entry, label }) => ({
      index,
      label,
      identifierValues: fields.map(({ id }) => ({
        id,
        value: entry[id] ?? ''
      }))
    }))
}

function activeAnimalOf(data, species, words, incompleteIndexes) {
  const { speciesId, speciesLabel, total, perAnimal } = species
  if (!perAnimal) {
    return {
      headingText: filled(words.singleEntryHeading, {
        speciesName: speciesLabel
      }),
      identifierValues: entriesOf(data, speciesId)[0] ?? {}
    }
  }
  const [activeIndex] = incompleteIndexes
  return activeIndex === undefined
    ? null
    : {
        headingText: filled(words.activeEntryHeading, {
          speciesName: speciesLabel,
          number: activeIndex + 1,
          total
        }),
        identifierValues: entriesOf(data, speciesId)[activeIndex] ?? {}
      }
}

function panelOf(data, species, words) {
  const fields = identifierFieldsOf(species, words)
  const incompleteIndexes = incompleteIndexesOf(data, species)
  const activeAnimal = activeAnimalOf(data, species, words, incompleteIndexes)
  const hasIdentifierField = species.fields.some(
    ({ group }) => group === 'identifier'
  )
  return {
    speciesId: species.speciesId,
    speciesLabel: species.speciesLabel,
    identifierFields: fields,
    identifierHint: hasIdentifierField ? words.identifierHint : undefined,
    isComplete: activeAnimal === null,
    activeAnimal,
    showSaveButton: species.perAnimal && species.total > 1,
    saveButtonText:
      incompleteIndexes.length === 1
        ? words.saveAndFinish
        : words.saveAndAddAnother,
    savedAnimals: species.perAnimal ? savedAnimalsOf(data, species, fields) : []
  }
}

/**
 * The chosen commodities that need animal identification details, each with
 * a panel for each of its species: the fields to fill in for the first animal
 * not yet complete, and the animals already saved.
 */
function identificationGroups(data, words, options) {
  const groups = new Map()
  for (const species of speciesToIdentify(data, options)) {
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

const postedDateOf = (parts) => {
  const [day, month, year] = DATE_PARTS.map((part) => trimmed(parts[part]))
  return day || month || year ? `${day}/${month}/${year}` : ''
}

const postedIdentifierOf = (body, speciesId, fieldId) => {
  const posted =
    body.identifiers?.[speciesId]?.[fieldId] ??
    body[`identifiers[${speciesId}][${fieldId}]`]
  if (posted !== undefined) {
    return typeof posted === 'object' ? postedDateOf(posted) : posted
  }
  return postedDateOf(
    Object.fromEntries(
      DATE_PARTS.map((part) => [
        part,
        body[`identifiers[${speciesId}][${fieldId}][${part}]`]
      ])
    )
  )
}

function saveNextEntry(data, body, species) {
  const [firstIncompleteIndex] = incompleteIndexesOf(data, species)
  const activeIndex = species.perAnimal ? firstIncompleteIndex : 0
  if (activeIndex === undefined) {
    return
  }
  const entry = Object.fromEntries(
    species.fields.map(({ id }) => [
      id,
      trimmed(postedIdentifierOf(body, species.speciesId, id))
    ])
  )
  data.animalIdentifiers ??= {}
  data.animalIdentifiers[species.speciesId] ??= []
  data.animalIdentifiers[species.speciesId][activeIndex] = entry
}

/**
 * Saves the posted fields as the next animal of the species not yet complete.
 * Returns whether the species needs identification and the entry was saved.
 */
function saveEntryOf(data, body, speciesId, options) {
  const species = speciesToIdentify(data, options).find(
    (candidate) => candidate.speciesId === speciesId
  )
  if (!species) {
    return false
  }
  saveNextEntry(data, body, species)
  return true
}

/**
 * Saves the posted fields as the next animal of every species that has only
 * one animal.
 */
function saveEntriesOfSingleAnimalSpecies(data, body, options) {
  speciesToIdentify(data, options)
    .filter(({ total }) => total === 1)
    .forEach((species) => saveNextEntry(data, body, species))
}

/**
 * Drops one saved animal of a species. Returns whether an entry was dropped.
 */
function removeEntryOf(data, speciesId, index) {
  const entries = data.animalIdentifiers?.[speciesId]
  if (!Array.isArray(entries) || !entries[index]) {
    return false
  }
  entries.splice(index, 1)
  if (entries.length === 0) {
    delete data.animalIdentifiers[speciesId]
  }
  return true
}

const hasCompleteEntry = (data, { speciesId, fields }) =>
  entriesOf(data, speciesId).some((entry) => isComplete(entry, fields))

const requiresIdentifierMinimum = (data, identificationOptions) =>
  commodities.chosenSpeciesIds(data).length > 1 &&
  speciesWithIdentifierFields(data, identificationOptions).length > 0

/**
 * Whether the notification has the minimum identification: when several
 * species are chosen and one needs identification, at least one complete
 * entry for each species that does.
 */
const meetsIdentifierMinimum = (data, identificationOptions) =>
  !requiresIdentifierMinimum(data, identificationOptions) ||
  speciesWithIdentifierFields(data, identificationOptions).every((species) =>
    hasCompleteEntry(data, species)
  )

/**
 * Whether every animal of every species that needs identification has a
 * complete entry.
 */
const isIdentificationComplete = (data, identificationOptions) =>
  speciesWithIdentifierFields(data, identificationOptions).every(
    (species) =>
      species.total > 0 && incompleteIndexesOf(data, species).length === 0
  )

/**
 * One card for each chosen species that needs identification: its saved
 * animals, and whether the minimum identification is required and missing.
 */
function identificationCards(data, words, identificationOptions) {
  const isMinimumRequired = requiresIdentifierMinimum(
    data,
    identificationOptions
  )
  return speciesWithIdentifierFields(data, identificationOptions).map(
    (species) => {
      const fields = identifierFieldsOf(species, words)
      return {
        speciesId: species.speciesId,
        speciesLabel: species.speciesLabel,
        total: species.total,
        fields,
        savedAnimals: savedAnimalsOf(data, species, fields),
        isMinimumMissing: isMinimumRequired && !hasCompleteEntry(data, species)
      }
    }
  )
}

module.exports = {
  identifierFieldOf,
  meetsIdentifierMinimum,
  isIdentificationComplete,
  identificationCards,
  identificationGroups,
  saveEntryOf,
  saveEntriesOfSingleAnimalSpecies,
  removeEntryOf
}
