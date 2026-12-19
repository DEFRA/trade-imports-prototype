import { describe, expect, it } from 'vitest'
import { journeyContext } from '../../../test-support/converted-journey-context'
import { speciesIdOf } from '../../../test-support/heroku-first-notification-context'

const commodities = require('./commodities')
const {
  identifierFieldOf,
  identificationGroups,
  saveEntriesOfSingleAnimalSpecies,
  saveEntryOf,
  removeEntryOf
} = require('./identification-entries')

const { pageWordsOf } = journeyContext('sign-in-to-dashboard')

const words = pageWordsOf('animal-identification-details')

const byFieldSet = { identificationByFieldSet: true }

const dataWith = (commodityId, numberOfAnimals) => {
  const speciesId = speciesIdOf(commodityId)
  const data = { numberOfAnimals: { [speciesId]: numberOfAnimals } }
  commodities.chooseSpecies(data, [speciesId], byFieldSet)
  return { data, speciesId }
}

describe('the fields that identify an animal, by kind', () => {
  it('offers a date field as a date with the hint from the page file', () => {
    const field = identifierFieldOf(
      { id: 'hatching-date', type: 'date' },
      words
    )

    expect(field).toMatchObject({
      id: 'hatching-date',
      label: words.identifierFields['hatching-date'],
      kind: 'date',
      hint: words.dateHint,
      dateParts: ['day', 'month', 'year']
    })
  })

  it('offers a select field with its options and a prompt from the page file', () => {
    const field = identifierFieldOf(
      { id: 'classification', type: 'select', options: ['Broilers', 'Others'] },
      words
    )

    expect(field).toMatchObject({
      kind: 'select',
      options: ['Broilers', 'Others'],
      selectPrompt: 'Select a classification'
    })
  })

  it('offers any other field as text', () => {
    expect(identifierFieldOf({ id: 'ear-tag' }, words)).toEqual({
      id: 'ear-tag',
      label: words.identifierFields['ear-tag'],
      kind: 'text'
    })
  })
})

describe('the identification of a chosen species by field set', () => {
  it('asks for one set of details for each animal of a cattle species, with at least one identifier', () => {
    const { data } = dataWith('cattle', 2)

    const [{ speciesPanels }] = identificationGroups(data, words, byFieldSet)

    expect(speciesPanels[0].identifierFields.map(({ id }) => id)).toEqual([
      'passport',
      'ear-tag',
      'identification-number'
    ])
    expect(speciesPanels[0].identifierHint).toBe(words.identifierHint)
    expect(speciesPanels[0].activeAnimal.headingText).toBe(
      `Enter details for ${speciesPanels[0].speciesLabel} 1 of 2`
    )
  })

  it('asks for one set of details for a flock, kept shown after it is saved', () => {
    const { data, speciesId } = dataWith('bees', 40)

    saveEntriesOfSingleAnimalSpecies(
      data,
      { [`identifiers[${speciesId}][description]`]: 'Two hives' },
      byFieldSet
    )
    const [{ speciesPanels }] = identificationGroups(data, words, byFieldSet)

    expect(speciesPanels[0].isComplete).toBe(false)
    expect(speciesPanels[0].activeAnimal.identifierValues.description).toBe(
      'Two hives'
    )
    expect(speciesPanels[0].activeAnimal.headingText).toBe(
      `Enter details for ${speciesPanels[0].speciesLabel}`
    )
  })

  it('needs identification for a commodity the commodity code lists no fields for', () => {
    const { data } = dataWith('bees', 1)

    expect(data.needsAnimalIdentification).toBe(true)
  })

  it('is complete with one identifier among several fields', () => {
    const { data, speciesId } = dataWith('cattle', 1)

    saveEntriesOfSingleAnimalSpecies(
      data,
      { [`identifiers[${speciesId}][ear-tag]`]: 'UK123' },
      byFieldSet
    )
    const [{ speciesPanels }] = identificationGroups(data, words, byFieldSet)

    expect(speciesPanels[0].isComplete).toBe(true)
  })
})

describe('saving and removing one animal of a species', () => {
  it('saves the posted fields and says so for a species that needs identification', () => {
    const { data, speciesId } = dataWith('cattle', 1)

    const saved = saveEntryOf(
      data,
      { [`identifiers[${speciesId}][ear-tag]`]: 'UK123' },
      speciesId,
      byFieldSet
    )

    expect(saved).toBe(true)
    expect(data.animalIdentifiers[speciesId][0]['ear-tag']).toBe('UK123')
  })

  it('saves nothing and says so for an unknown species', () => {
    const { data } = dataWith('cattle', 1)

    const saved = saveEntryOf(
      data,
      { 'identifiers[unknown][ear-tag]': 'UK123' },
      'unknown',
      byFieldSet
    )

    expect(saved).toBe(false)
    expect(data.animalIdentifiers).toBeUndefined()
  })

  it('drops a saved animal and says so', () => {
    const { data, speciesId } = dataWith('cattle', 1)
    saveEntryOf(
      data,
      { [`identifiers[${speciesId}][ear-tag]`]: 'UK123' },
      speciesId,
      byFieldSet
    )

    expect(removeEntryOf(data, speciesId, 0)).toBe(true)
    expect(data.animalIdentifiers[speciesId]).toBeUndefined()
  })

  it('drops nothing and says so for an index with no saved animal', () => {
    const { data, speciesId } = dataWith('cattle', 1)

    expect(removeEntryOf(data, speciesId, 3)).toBe(false)
  })
})
