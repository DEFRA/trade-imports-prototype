const commodities = require('./commodities')
const entries = require('./identification-entries')
const { trimmed } = require('../converted-heroku/posted-values')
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

const animalIdentificationDetailsPage = {
  get(ctx, model) {
    Object.assign(model, {
      overviewAddress: overviewAddressOf(ctx),
      selectedCommodityRows: commodities
        .consignmentRows(ctx.data)
        .map((row) => ({
          ...row,
          numberOfAnimals: commodities.numberOfAnimalsOf(ctx.data, row)
        })),
      commodityGroups: entries.identificationGroups(
        ctx.data,
        ctx.page.content.text
      )
    })
  },

  validate(ctx) {
    return { ok: true, value: requestedAction(trimmed(ctx.body.action)) }
  },

  process(ctx, { removal, savedSpeciesId }) {
    if (removal) {
      entries.removeEntryOf(ctx.data, removal.speciesId, removal.index)
      return { redirect: ctx.page.path }
    }
    if (savedSpeciesId) {
      entries.saveEntryOf(ctx.data, ctx.body, savedSpeciesId)
      return { redirect: ctx.page.path }
    }
    entries.saveEntriesOfSingleAnimalSpecies(ctx.data, ctx.body)
    return returnToOverview(ctx)
  }
}

module.exports = { animalIdentificationDetailsPage }
