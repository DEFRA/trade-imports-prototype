import { describe, expect, it } from 'vitest'
import { journeyContext } from '../../../test-support/converted-journey-context'

const commodities = require('./commodities')
const {
  animalIdentificationDetailsPageOf
} = require('./animal-identification-details')

const { contextForPage } = journeyContext('sign-in-to-dashboard')

const page = animalIdentificationDetailsPageOf({
  identificationByFieldSet: true
})

const modelFor = (commodity, savedEntry) => {
  const speciesId = commodity.species[0].id
  const data = { numberOfAnimals: { [speciesId]: 1 } }
  commodities.chooseSpecies(data, [speciesId], {
    identificationByFieldSet: true
  })
  if (savedEntry) {
    data.animalIdentifiers = { [speciesId]: [savedEntry] }
  }
  const model = {}
  page.get(contextForPage('animal-identification-details', { data }), model)
  return { speciesId, panel: model.commodityGroups[0].speciesPanels[0] }
}

const fieldOfKind = (kind) => {
  for (const commodity of commodities.liveCommodities()) {
    const { speciesId, panel } = modelFor(commodity)
    const field = panel.identifierFields.find((item) => item.kind === kind)
    if (field) {
      return { commodity, speciesId, field }
    }
  }
  throw new Error(`No live commodity identifies an animal with a ${kind} field`)
}

describe('the animal identification details page', () => {
  it('gives a date field one input for each part, named for its species and field, with the saved value', () => {
    const { commodity, speciesId, field } = fieldOfKind('date')
    const words = contextForPage('animal-identification-details').page.content
      .text

    const { panel } = modelFor(commodity, { [field.id]: '27/3/2026' })
    const { dateItems } = panel.identifierFields.find(
      ({ id }) => id === field.id
    )

    expect(dateItems).toEqual([
      {
        id: `identifier-${speciesId}-${field.id}-day`,
        name: `identifiers[${speciesId}][${field.id}][day]`,
        label: words.date.day,
        value: '27',
        classes: 'govuk-input--width-2'
      },
      {
        id: `identifier-${speciesId}-${field.id}-month`,
        name: `identifiers[${speciesId}][${field.id}][month]`,
        label: words.date.month,
        value: '3',
        classes: 'govuk-input--width-2'
      },
      {
        id: `identifier-${speciesId}-${field.id}-year`,
        name: `identifiers[${speciesId}][${field.id}][year]`,
        label: words.date.year,
        value: '2026',
        classes: 'govuk-input--width-4'
      }
    ])
  })

  it('gives a select field its prompt then its options, with the saved option selected', () => {
    const { commodity, field } = fieldOfKind('select')
    const [, chosenOption] = field.options

    const { panel } = modelFor(commodity, { [field.id]: chosenOption })
    const { selectItems } = panel.identifierFields.find(
      ({ id }) => id === field.id
    )

    expect(selectItems).toEqual([
      { value: '', text: field.selectPrompt },
      ...field.options.map((option) => ({
        value: option,
        text: option,
        selected: option === chosenOption
      }))
    ])
  })
})
