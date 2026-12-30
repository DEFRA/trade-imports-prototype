const commodities = require('./commodities')
const entries = require('./identification-entries')
const { trimmed } = require('./posted-values')
const { overviewAddressOf, returnToOverview } = require('./save-and-return')

const REMOVE_PREFIX = 'remove:'
const SAVE_PREFIX = 'save:'

function requestedAction(action) {
  if (action.startsWith(REMOVE_PREFIX)) {
    const separatorIndex = action.lastIndexOf(':')
    return {
      removal: {
        speciesId: action.slice(REMOVE_PREFIX.length, separatorIndex),
        index: Number(action.slice(separatorIndex + 1))
      }
    }
  }
  if (action.startsWith(SAVE_PREFIX)) {
    return { savedSpeciesId: action.slice(SAVE_PREFIX.length) }
  }
  return {}
}

const dateItemsOf = ({ field, speciesId, value, words }) => {
  const parts = value.split('/')
  return field.dateParts.map((part, index) => ({
    id: `identifier-${speciesId}-${field.id}-${part}`,
    name: `identifiers[${speciesId}][${field.id}][${part}]`,
    label: words.date[part],
    value: parts[index],
    classes: part === 'year' ? 'govuk-input--width-4' : 'govuk-input--width-2'
  }))
}

const selectItemsOf = ({ field, value }) => [
  { value: '', text: field.selectPrompt },
  ...field.options.map((option) => ({
    value: option,
    text: option,
    selected: option === value
  }))
]

const fieldWithItemsOf = ({ field, panel, words }) => {
  const value = panel.activeAnimal?.identifierValues[field.id] || ''
  if (field.kind === 'date') {
    return {
      ...field,
      dateItems: dateItemsOf({
        field,
        speciesId: panel.speciesId,
        value,
        words
      })
    }
  }
  if (field.kind === 'select') {
    return { ...field, selectItems: selectItemsOf({ field, value }) }
  }
  return field
}

const groupsWithFieldItemsOf = (groups, words) =>
  groups.map((group) => ({
    ...group,
    speciesPanels: group.speciesPanels.map((panel) => ({
      ...panel,
      identifierFields: panel.identifierFields.map((field) =>
        fieldWithItemsOf({ field, panel, words })
      )
    }))
  }))

/**
 * The animal identification details page's hooks. Each option is off unless
 * set: `speciesWithCommonName` names a species with its common name and shows
 * the species column, and `identificationByFieldSet` identifies a live animal
 * by the field set of its species or commodity.
 */
const animalIdentificationDetailsPageOf = ({
  speciesWithCommonName = false,
  identificationByFieldSet = false
} = {}) => {
  const options = { speciesWithCommonName, identificationByFieldSet }
  return {
    get(ctx, model) {
      Object.assign(model, {
        overviewAddress: overviewAddressOf(ctx),
        showsSpeciesColumn: speciesWithCommonName,
        selectedCommodityRows: commodities
          .consignmentRows(ctx.data, { speciesWithCommonName })
          .map((row) => ({
            ...row,
            numberOfAnimals: commodities.numberOfAnimalsOf(ctx.data, row)
          })),
        commodityGroups: groupsWithFieldItemsOf(
          entries.identificationGroups(
            ctx.data,
            ctx.page.content.text,
            options
          ),
          ctx.page.content.text
        )
      })
    },

    validate(ctx) {
      return { ok: true, value: requestedAction(trimmed(ctx.body.action)) }
    },

    process(ctx, { removal, savedSpeciesId }) {
      if (removal) {
        if (
          !entries.removeEntryOf(ctx.data, removal.speciesId, removal.index)
        ) {
          console.warn('Unknown identification removal ignored', {
            journeyId: ctx.journey.id,
            pageId: ctx.page.id,
            speciesId: removal.speciesId,
            index: removal.index
          })
        }
        return { redirect: ctx.page.path }
      }
      if (savedSpeciesId) {
        if (!entries.saveEntryOf(ctx.data, ctx.body, savedSpeciesId, options)) {
          console.warn(
            'Identification save for a species not needing identification ignored',
            {
              journeyId: ctx.journey.id,
              pageId: ctx.page.id,
              speciesId: savedSpeciesId
            }
          )
        }
        return { redirect: ctx.page.path }
      }
      entries.saveEntriesOfSingleAnimalSpecies(ctx.data, ctx.body, options)
      return returnToOverview(ctx)
    }
  }
}

module.exports = { animalIdentificationDetailsPageOf }
