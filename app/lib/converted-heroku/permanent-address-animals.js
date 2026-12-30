const commodities = require('./commodities')
const {
  permanentAddressAnimals,
  storeAddressInSection
} = require('./address-sections')
const {
  ADDRESS_FIELDS,
  HOME_COUNTRY,
  kebabCased,
  missingRequiredFieldErrors
} = require('./address-fields')
const { filled } = require('./filled-text')
const { refusal } = require('./page-errors')
const { trimmed } = require('./posted-values')
const { addressOfPage, wordsOfPage } = require('./journey-pages')
const { overviewAddressOf, returnToOverview } = require('./save-and-return')

const SAME_AS_DESTINATION = 'same-as-pod'
const NEW_ADDRESS = 'new-address'

const detailsIdPrefixOf = (animalKey) =>
  `permanentAddressDetails-${animalKey.replace(/:/g, '-')}`

const choiceErrorKeyOf = (animalKey) => `permanentAddressChoice-${animalKey}`

const emptyDetails = () =>
  Object.fromEntries(ADDRESS_FIELDS.map((field) => [field, '']))

const postedChoices = (body) =>
  Object.fromEntries(
    Object.entries(body.permanentAddressChoice ?? {}).map(([key, value]) => [
      key,
      trimmed(value)
    ])
  )

const postedDetails = (body) =>
  Object.fromEntries(
    Object.entries(body.permanentAddressDetails ?? {}).map(([key, fields]) => [
      key,
      Object.fromEntries(
        ADDRESS_FIELDS.map((field) => [field, trimmed(fields?.[field])])
      )
    ])
  )

function detailsOfStoredAddress(entry) {
  if (!entry?.address) {
    return emptyDetails()
  }
  const { address } = entry
  const [addressLine1, addressLine2, townOrCity, postcode] =
    address.addressLines ?? []
  return {
    name: address.name ?? '',
    addressLine1: addressLine1 ?? '',
    addressLine2: addressLine2 ?? '',
    townOrCity: townOrCity ?? '',
    county: address.county ?? '',
    postcode: postcode ?? '',
    email: address.email ?? '',
    phone: address.phone ?? ''
  }
}

const addressOfDetails = (details) => ({
  name: details.name,
  addressLines: [
    details.addressLine1,
    details.addressLine2,
    details.townOrCity,
    details.postcode
  ].filter(Boolean),
  county: details.county,
  country: HOME_COUNTRY,
  email: details.email,
  phone: details.phone
})

function animalHeadingOf({ speciesId, number }, { speciesWithCommonName }) {
  const match = commodities.speciesMatchOf(speciesId)
  const speciesName = speciesWithCommonName
    ? commodities.commonAndLatinNameOf(match)
    : match.species.label
  return `${speciesName} ${number}`
}

const animalsWithHeadings = (data, headingOptions) =>
  permanentAddressAnimals(data).map((animal) => ({
    ...animal,
    heading: animalHeadingOf(animal, headingOptions)
  }))

function identifiersOf(data, animal, journey) {
  const labels = wordsOfPage(
    journey,
    'animal-identification-details'
  ).identifierFields
  const { commodity } = commodities.speciesMatchOf(animal.speciesId)
  const entry = data.animalIdentifiers?.[animal.speciesId]?.[animal.number - 1]
  return commodities
    .identifierFieldIdsOf(commodity)
    .map((fieldId) => ({
      label: labels[fieldId],
      value: trimmed(entry?.[fieldId])
    }))
    .filter(({ value }) => value)
}

function errorsOfAnimal(animal, choice, details, ctx) {
  const words = ctx.page.content.text
  if (choice === SAME_AS_DESTINATION && !ctx.data.placeOfDestinationAddress) {
    return {
      [choiceErrorKeyOf(animal.key)]: {
        text: words.errors.noDestination,
        href: `#permanent-address-choice-${animal.key}`
      }
    }
  }
  if (choice !== NEW_ADDRESS) {
    return {}
  }
  const prefix = detailsIdPrefixOf(animal.key)
  return missingRequiredFieldErrors({
    fields: ADDRESS_FIELDS,
    posted: details[animal.key] ?? {},
    words: words.errors,
    errorOf: (field, text) => {
      const id = `${prefix}-${kebabCased(field)}`
      return [
        id,
        {
          text,
          summary: filled(words.errors.summary[field], {
            animal: animal.heading
          }),
          href: `#${id}`
        }
      ]
    }
  })
}

function storeAnimalAddress(data, animalKey, choice, address, addressId) {
  data.permanentAnimalAddresses ??= {}
  data.permanentAnimalAddresses[animalKey] = {
    choice,
    addressId,
    address: { country: HOME_COUNTRY, email: '', phone: '', ...address }
  }
}

function syncSummary(data, animals, summaryTemplate) {
  const stored = data.permanentAnimalAddresses ?? {}
  const allAtDestination = animals.every(
    ({ key }) => stored[key]?.choice === SAME_AS_DESTINATION
  )
  if (allAtDestination && data.placeOfDestinationAddress) {
    data.permanentAddressSameAsDestination = 'yes'
    storeAddressInSection(data, 'permanent-address', {
      ...data.placeOfDestinationAddress,
      id: data.placeOfDestinationAddressId
    })
    data.permanentAddressSummary = null
    return
  }
  data.permanentAddressSameAsDestination = 'no'
  const answered = animals
    .map(({ key }) => stored[key])
    .filter((entry) => entry?.address)
  if (answered.length === 1) {
    const [{ address, addressId }] = answered
    storeAddressInSection(data, 'permanent-address', {
      ...address,
      id: addressId
    })
    data.permanentAddressSummary = null
    return
  }
  data.permanentAddressId = null
  data.permanentAddress = null
  data.permanentAddressSummary = filled(summaryTemplate, {
    count: animals.length
  })
}

function resetWhenNotAtDestination(ctx) {
  const { data } = ctx
  if (data.permanentAddressSameAsDestination === 'no') {
    return
  }
  const hadStoredAddress = Boolean(
    data.permanentAddress || data.permanentAddressSummary
  )
  data.permanentAddressSameAsDestination = 'no'
  data.permanentAddress = null
  data.permanentAddressId = null
  data.permanentAddressSummary = null
  if (hadStoredAddress) {
    console.info('Permanent address cleared on opening', {
      journeyId: ctx.journey.id,
      pageId: ctx.page.id
    })
  }
}

function warnOfUnlistedChoices(ctx, choices) {
  const listed = [SAME_AS_DESTINATION, NEW_ADDRESS, '']
  Object.entries(choices)
    .filter(([, choice]) => !listed.includes(choice))
    .forEach(([animalKey]) =>
      console.warn('Unlisted answer ignored', {
        journeyId: ctx.journey.id,
        pageId: ctx.page.id,
        field: choiceErrorKeyOf(animalKey)
      })
    )
}

/**
 * The page hooks of the permanent address page. With `speciesWithCommonName`,
 * each animal is headed by its species' common name and Latin name, rather
 * than the Latin name alone.
 */
const permanentAddressAnimalsPageOf = ({
  speciesWithCommonName = false
} = {}) => ({
  getOnError: true,

  load(ctx) {
    resetWhenNotAtDestination(ctx)
  },

  get(ctx, model) {
    const { data, journey } = ctx
    const stored = data.permanentAnimalAddresses ?? {}
    const errors = model.errors ?? {}
    const destination = data.placeOfDestinationAddress
    const destinationLine = destination
      ? [destination.name, ...(destination.addressLines ?? [])].join(', ')
      : ''
    Object.assign(model, {
      errors,
      errorList: Object.values(errors).map(({ summary, text, href }) => ({
        text: summary ?? text,
        href
      })),
      destinationLine,
      overviewAddress: overviewAddressOf(ctx),
      consignmentDetailsAddress: addressOfPage(journey, 'consignment-details'),
      animals: animalsWithHeadings(data, { speciesWithCommonName }).map(
        (animal) => ({
          ...animal,
          identifiers: identifiersOf(data, animal, journey),
          choice:
            model.values?.choices?.[animal.key] ?? stored[animal.key]?.choice,
          details:
            model.values?.details?.[animal.key] ??
            detailsOfStoredAddress(stored[animal.key]),
          detailsIdPrefix: detailsIdPrefixOf(animal.key),
          choiceError: errors[choiceErrorKeyOf(animal.key)]
        })
      )
    })
  },

  validate(ctx) {
    const choices = postedChoices(ctx.body)
    const details = postedDetails(ctx.body)
    warnOfUnlistedChoices(ctx, choices)
    const errors = Object.assign(
      {},
      ...animalsWithHeadings(ctx.data, { speciesWithCommonName }).map(
        (animal) => errorsOfAnimal(animal, choices[animal.key], details, ctx)
      )
    )
    if (Object.keys(errors).length) {
      return refusal({ errors, values: { choices, details } })
    }
    return { ok: true, value: { choices, details } }
  },

  process(ctx, { choices, details }) {
    const { data } = ctx
    const animals = permanentAddressAnimals(data)
    animals.forEach(({ key }) => {
      if (choices[key] === SAME_AS_DESTINATION) {
        storeAnimalAddress(
          data,
          key,
          SAME_AS_DESTINATION,
          data.placeOfDestinationAddress,
          data.placeOfDestinationAddressId ?? null
        )
      } else if (choices[key] === NEW_ADDRESS) {
        storeAnimalAddress(
          data,
          key,
          NEW_ADDRESS,
          addressOfDetails(details[key] ?? emptyDetails()),
          null
        )
      }
    })
    syncSummary(data, animals, ctx.page.content.text.summary)
    return returnToOverview(ctx)
  }
})

module.exports = { permanentAddressAnimalsPageOf }
