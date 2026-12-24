const addressSections = require('./address-sections')
const commodities = require('./commodities')
const { identificationCards } = require('./identification-entries')
const { completenessOf } = require('./notification-completeness')
const { filled } = require('./filled-text')
const { optionLabelOf } = require('./option-label')
const { addressOfPage, wordsOfPage } = require('./journey-pages')
const { listOf, trimmed } = require('./posted-values')
const {
  certificationPurposeOptionsOf,
  unweanedOptionsOf
} = require('./additional-animal-details')
const { meansOfTransportOptionsOf } = require('./arrival-details')
const {
  internalMarketPurposeOptionsOf,
  reasonOptionsOf
} = require('./reason-for-import')
const {
  documentTypeLabelOf,
  documentTypeOptionsOf
} = require('./uploaded-documents')

const titleCased = (text) =>
  text
    .split(/\s+/)
    .filter(Boolean)
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1).toLowerCase())
    .join(' ')

const row = (key, value) => ({ key, value })

const addressValue = (address) => {
  const formatted = addressSections.formatAddress(address)
  return formatted ? { isAddress: true, ...formatted } : null
}

const commaSeparatedAddressValue = (address) => {
  const lines = trimmed(address)
    .split(',')
    .map((line) => line.trim())
    .filter(Boolean)
  return lines.length > 1 ? { isAddress: true, lines } : (lines[0] ?? null)
}

const contactAddressValue = (contactAddress) => {
  const [name, ...lines] = trimmed(contactAddress)
    .split('\n')
    .map((line) => line.trim())
    .filter(Boolean)
  return name ? { isAddress: true, name, lines } : null
}

const isEmptyValue = (value) => value == null || trimmed(value) === ''

const displayedRow = ({ key, value }, { hasError, notApplicable }) => {
  if (!isEmptyValue(value)) {
    return { key, value }
  }
  return hasError
    ? { key, value: '', isMissing: true }
    : { key, value: notApplicable }
}

function displayedCard(card, { hasError, notApplicable }) {
  const display = (rows) =>
    rows.map((item) => displayedRow(item, { hasError, notApplicable }))
  return {
    ...card,
    hasError,
    errorMessage: hasError ? card.errorMessage : null,
    rows: display(card.rows ?? []),
    ...(card.sections && {
      sections: card.sections.map((section) => ({
        ...section,
        rows: display(section.rows)
      }))
    }),
    ...(card.permanentAddressSection && {
      permanentAddressSection: {
        ...card.permanentAddressSection,
        rows: display(card.permanentAddressSection.rows)
      }
    }),
    ...(card.documents && {
      documents: card.documents.map((document) => ({
        ...document,
        rows: display(document.rows)
      }))
    })
  }
}

const speciesLabelOf = (match, { layout, identificationOptions }) =>
  layout === 'by-commodity'
    ? commodities.speciesNameOf(match, identificationOptions ?? {})
    : titleCased(match.species.label ?? '')

const speciesLabelsOf = (data, options) =>
  commodities
    .chosenSpeciesIds(data)
    .map((speciesId) => commodities.speciesMatchOf(speciesId))
    .filter(Boolean)
    .map((match) => speciesLabelOf(match, options))
    .filter(Boolean)
    .join(', ')

function importReasonRows(data, words, pageWords) {
  const reasonPageWords = pageWords.reason
  const followUpRows = {
    'Internal market': [
      row(
        words.purpose,
        optionLabelOf(
          internalMarketPurposeOptionsOf(reasonPageWords),
          data.internalMarketPurpose
        )
      )
    ],
    'Transhipment or onward travel': [
      row(words.destinationCountry, data.transhipmentDestinationCountry)
    ],
    Transit: [
      row(words.exitBorderControlPost, data.transitExitBorderControlPost),
      row(words.destinationCountry, data.transitDestinationCountry)
    ],
    'Temporary admission horses': [
      row(words.exitDate, data.temporaryAdmissionExitDate),
      row(words.portOfExit, data.temporaryAdmissionPortOfExit)
    ]
  }
  return [
    row(
      words.reason,
      optionLabelOf(reasonOptionsOf(reasonPageWords, data), data.importReason)
    ),
    ...(followUpRows[data.importReason] ?? [])
  ]
}

function animalCountRowsOf(data, { speciesId, commodity }, words) {
  return [
    row(words.numberOfAnimals, data.numberOfAnimals?.[speciesId]),
    ...(commodity.asksForPackages
      ? [row(words.numberOfPackages, data.numberOfPackages?.[speciesId])]
      : [])
  ]
}

function quantityRowsOf(data, { speciesId, commodity }, words) {
  if (commodity.isGerminalProduct) {
    return [
      row(words.germinalQuantity, data.germinalQuantity?.[speciesId]),
      row(words.germinalPackages, data.germinalPackages?.[speciesId])
    ]
  }
  return animalCountRowsOf(data, { speciesId, commodity }, words)
}

function commodityDetailsSections(data, words) {
  return commodities.chosenSpeciesIds(data).flatMap((speciesId) => {
    const match = commodities.speciesMatchOf(speciesId)
    if (!match) {
      return []
    }
    const { commodity } = match
    const commonName = commodities.commonNameOf(match)
    return [
      {
        title: commonName,
        rows: [
          row(words.commodityCode, `${commodity.code} (${commonName})`),
          ...animalCountRowsOf(data, { speciesId, commodity }, words)
        ]
      }
    ]
  })
}

function speciesIdentificationErrorOf(identificationCard, words) {
  const errorText =
    identificationCard.total >= 1
      ? words.species.errors.identifier
      : words.species.errors.numberOfAnimals
  return filled(errorText, {
    species: identificationCard.speciesLabel.toLowerCase()
  })
}

function speciesCardsOf(data, words, pageWords, options) {
  return identificationCards(
    data,
    pageWords.identification,
    options.identificationOptions
  ).map((card, index) => ({
    kind: 'species',
    modifier: 'app-review-card--species',
    id: `review-species-${index + 1}`,
    title: titleCased(card.speciesLabel),
    changeHref: options.changeAddressOf('animal-identification-details'),
    errorMessage: speciesIdentificationErrorOf(card, words),
    hasError: card.isMinimumMissing,
    animalTable: card.savedAnimals.length
      ? {
          headers: [
            words.species.animal,
            ...card.fields.map(({ label }) => label)
          ],
          rows: card.savedAnimals.map(({ label, identifierValues }) => ({
            label,
            values: identifierValues.map(({ value }) => value)
          }))
        }
      : null
  }))
}

function transporterRows(data, words) {
  const transporter = data.transporter ?? {}
  const [prefix] = trimmed(transporter.approvalNumber).split('/')
  return [
    row(words.name, transporter.name),
    row(words.address, commaSeparatedAddressValue(transporter.address)),
    row(words.country, words.countries[prefix]),
    row(words.approvalNumber, transporter.approvalNumber),
    row(words.type, transporter.type)
  ]
}

function rolesRows(data, rolesWords) {
  return addressSections
    .shownSections(data)
    .filter(({ kind }) => kind !== 'permanent-address')
    .map((section) =>
      row(
        rolesWords.sections[section.id].heading,
        section.kind === 'cph'
          ? data[section.valueKey]
          : addressValue(data[section.addressKey])
      )
    )
}

function permanentAddressSection(data, words) {
  const isShown = addressSections
    .shownSections(data)
    .some(({ kind }) => kind === 'permanent-address')
  if (!isShown) {
    return null
  }
  const animals = addressSections.permanentAddressAnimals(data)
  const rows = animals.length
    ? animals.map(({ speciesId, number, key }) => {
        const match = commodities.speciesMatchOf(speciesId)
        const address =
          data.permanentAnimalAddresses?.[key]?.address ?? data.permanentAddress
        return row(
          filled(words.animal, {
            name: commodities.commonNameOf(match),
            number
          }),
          addressValue(address)
        )
      })
    : [row(words.address, addressValue(data.permanentAddress))]
  return { title: words.title, rows }
}

function documentCards(data, words, pageWords) {
  return (data.uploadedDocuments ?? []).map((document, index) => ({
    title: filled(words.document, { number: index + 1 }),
    rows: [
      row(words.reference, document.documentReference),
      row(
        words.type,
        documentTypeLabelOf(
          documentTypeOptionsOf(pageWords.upload),
          document.documentType
        )
      ),
      row(words.dateOfIssue, document.dateOfIssue),
      row(words.attachment, document.fileName)
    ]
  }))
}

function otherPageWordsOf(journey) {
  return {
    reason: wordsOfPage(journey, 'reason-for-import'),
    additional: wordsOfPage(journey, 'additional-animal-details'),
    arrival: wordsOfPage(journey, 'arrival-details'),
    identification: wordsOfPage(journey, 'animal-identification-details'),
    roles: wordsOfPage(journey, 'roles-and-addresses'),
    upload: wordsOfPage(journey, 'upload-documents')
  }
}

function additionalDetailsRows(data, words, pageWords) {
  return [
    row(
      words.certifiedFor,
      optionLabelOf(
        certificationPurposeOptionsOf(pageWords.additional),
        data.certificationPurpose
      )
    ),
    ...(commodities.asksAboutUnweanedAnimals(data)
      ? [
          row(
            words.unweaned,
            optionLabelOf(
              unweanedOptionsOf(pageWords.additional),
              data.unweanedAnimals
            )
          )
        ]
      : [])
  ]
}

function arrivalRows(data, words, pageWords, { includesShipment }) {
  return [
    row(words.portOfEntry, data.portOfEntry),
    ...(includesShipment
      ? [row(words.arrivalDate, data.arrivalDateAtPort)]
      : []),
    row(
      words.meansOfTransport,
      optionLabelOf(
        meansOfTransportOptionsOf(pageWords.arrival),
        data.meansOfTransport
      )
    ),
    row(words.transportIdentification, data.transportIdentification),
    row(words.transportDocumentReference, data.transportDocumentReference)
  ]
}

function partCardsOf(ctx, words, pageWords, options) {
  const { data } = ctx
  const { asksForContactAddress, identificationOptions, changeAddressOf } =
    options
  const complete = completenessOf(ctx, {
    asksForContactAddress,
    identificationOptions
  })
  const card = (id, title, pageId, fields) => ({
    id: `review-${id}`,
    title: words[title].title,
    errorMessage: words[title].error,
    changeHref: changeAddressOf(pageId),
    ...fields
  })
  const checked = (value, isComplete) => ({ value, isComplete })
  return {
    origin: checked(
      card('import-details', 'origin', 'origin-of-the-import', {
        rows: [
          row(words.origin.countryOfOrigin, data.countryOfOrigin),
          row(words.origin.regionOfOriginCode, data.regionOfOriginCode),
          row(words.origin.internalReference, data.internalReference)
        ]
      }),
      complete.origin
    ),
    animalDetails: checked(
      card('animal-details', 'animalDetails', 'what-are-you-importing', {
        rows: [
          row(
            words.animalDetails.commodityCode,
            commodities
              .chosenCommoditiesOf(data)
              .map(({ code, name }) => `${code} (${name})`)
              .join(', ')
          ),
          row(words.animalDetails.species, speciesLabelsOf(data, options))
        ]
      }),
      complete.commodity
    ),
    importReason: checked(
      card('import-reason', 'importReason', 'reason-for-import', {
        rows: importReasonRows(data, words.importReason, pageWords)
      }),
      complete.importReason
    ),
    commodityDetails: checked(
      card('commodity-details', 'commodityDetails', 'consignment-details', {
        kind: 'commodityDetails',
        sections: commodityDetailsSections(data, words.commodityDetails)
      }),
      complete.consignmentDetails
    ),
    additionalDetails: checked(
      card(
        'additional-animal-details',
        'additionalDetails',
        'additional-animal-details',
        {
          rows: additionalDetailsRows(data, words.additionalDetails, pageWords)
        }
      ),
      complete.additionalDetails
    ),
    arrival: checked(
      card('arrival-details', 'arrival', 'arrival-details', {
        rows: arrivalRows(data, words.arrival, pageWords, options)
      }),
      complete.arrival
    ),
    transitCountries: checked(
      card('transit-countries', 'transitCountries', 'transit-countries', {
        rows: [
          row(
            words.transitCountries.countries,
            listOf(data.transitCountries, 'transitCountries').join(', ')
          )
        ]
      }),
      true
    ),
    transporter: checked(
      card('transport-details', 'transporter', 'transporter', {
        rows: transporterRows(data, words.transporter)
      }),
      complete.transporter
    ),
    documents: checked(
      card('uploaded-documents', 'documents', 'upload-documents', {
        documents: documentCards(data, words.documents, pageWords)
      }),
      true
    ),
    roles: checked(
      card('roles-and-addresses', 'addresses', 'roles-and-addresses', {
        rows: rolesRows(data, pageWords.roles),
        permanentAddressSection: permanentAddressSection(
          data,
          words.addresses.permanentAddress
        )
      }),
      complete.addresses
    ),
    ...(asksForContactAddress && {
      contactAddress: checked(
        card(
          'contact-address',
          'contactAddress',
          'contact-address-for-consignment',
          {
            rows: [
              row(
                words.contactAddress.contactAddress,
                contactAddressValue(data.contactAddress)
              )
            ]
          }
        ),
        complete.contactAddress
      )
    })
  }
}

function shownPartCardsOf(ctx, words, pageWords, options) {
  const cards = partCardsOf(ctx, words, pageWords, options)
  return Object.fromEntries(
    Object.entries(cards).map(([part, { value, isComplete }]) => [
      part,
      displayedCard(value, {
        hasError: options.showsErrors && !isComplete,
        notApplicable: words.notApplicable
      })
    ])
  )
}

const travelsThroughTransitCountries = (data) =>
  Boolean(data.needsTransitCountries) ||
  listOf(data.transitCountries, 'transitCountries').length > 0

const contactSections = (cards, { asksForContactAddress }) =>
  asksForContactAddress
    ? [{ id: 'contact', cards: [cards.contactAddress] }]
    : []

function sectionsByPart(ctx, words, pageWords, options) {
  const { data } = ctx
  const cards = shownPartCardsOf(ctx, words, pageWords, options)
  const speciesCards = speciesCardsOf(data, words, pageWords, options).map(
    (speciesCard) =>
      displayedCard(speciesCard, {
        hasError: options.showsErrors && speciesCard.hasError,
        notApplicable: words.notApplicable
      })
  )
  return [
    {
      id: 'about',
      cards: [cards.origin, cards.animalDetails, cards.importReason]
    },
    {
      id: 'goods',
      cards: [cards.commodityDetails, ...speciesCards, cards.additionalDetails]
    },
    {
      id: 'transport',
      cards: [
        cards.arrival,
        ...(travelsThroughTransitCountries(data)
          ? [cards.transitCountries]
          : []),
        cards.transporter
      ]
    },
    { id: 'documents', cards: [cards.documents] },
    { id: 'addresses', cards: [cards.roles] },
    ...contactSections(cards, options)
  ]
}

function identificationTableOf({ fields, savedAnimals }, words, options) {
  const answeredColumns = fields
    .map((field, column) => ({ field, column }))
    .filter(({ column }) =>
      savedAnimals.some(
        ({ identifierValues }) => trimmed(identifierValues[column].value) !== ''
      )
    )
  return {
    headers: [
      words.species.animal,
      ...answeredColumns.map(({ field }) => field.label)
    ],
    rows: savedAnimals.map(({ label, identifierValues }) => ({
      label,
      values: answeredColumns.map(
        ({ column }) => identifierValues[column].value
      )
    })),
    changeHref: options.changeAddressOf('animal-identification-details')
  }
}

function identificationOfSpecies(identificationCard, words, options) {
  if (!identificationCard) {
    return {}
  }
  const hasError = options.showsErrors && identificationCard.isMinimumMissing
  const hasSavedAnimals = identificationCard.savedAnimals.length > 0
  const showsIdentificationError =
    options.showsActionRequired && !hasSavedAnimals
  return {
    hasError,
    errorMessage: hasError
      ? speciesIdentificationErrorOf(identificationCard, words)
      : null,
    ...(hasSavedAnimals && {
      identification: identificationTableOf(identificationCard, words, options)
    }),
    ...(showsIdentificationError && {
      identificationError: words.commodityCard.identificationMissing
    })
  }
}

function speciesBlockOf(data, species, words, pageWords, options) {
  const identificationCard = identificationCards(
    data,
    pageWords.identification,
    options.identificationOptions
  ).find(({ speciesId }) => speciesId === species.speciesId)
  const consignmentAddress = options.changeAddressOf('consignment-details')
  return {
    id: `review-species-${species.speciesId}`,
    speciesLabel: commodities.speciesNameOf(
      species,
      options.identificationOptions ?? {}
    ),
    rows: quantityRowsOf(data, species, words.commodityCard).map(
      (quantityRow, index) => ({
        ...displayedRow(quantityRow, {
          hasError: false,
          notApplicable: words.notApplicable
        }),
        changeHref: index === 0 ? consignmentAddress : undefined
      })
    ),
    ...identificationOfSpecies(identificationCard, words, options)
  }
}

function commodityCardsOf(data, words, pageWords, options) {
  const cardsByCommodityId = new Map()
  commodities.chosenSpeciesIds(data).forEach((speciesId) => {
    const match = commodities.speciesMatchOf(speciesId)
    if (!match) {
      return
    }
    const { commodity } = match
    if (!cardsByCommodityId.has(commodity.id)) {
      cardsByCommodityId.set(commodity.id, {
        kind: 'commodity',
        id: `review-commodity-${commodity.id}`,
        title: commodities.commodityGroupHeadingOf(commodity),
        changeHref: options.changeAddressOf('consignment-details'),
        speciesBlocks: []
      })
    }
    cardsByCommodityId
      .get(commodity.id)
      .speciesBlocks.push(
        speciesBlockOf(data, { ...match, speciesId }, words, pageWords, options)
      )
  })
  return [...cardsByCommodityId.values()]
}

function goodsWeightAndTemperatureCards(data, words, { changeAddressOf }) {
  if (!data.germinalProductsOnly) {
    return []
  }
  const cardWords = words.goodsWeightAndTemperature
  const grossWeight = trimmed(data.grossWeight)
  const shown = (key, value, pageId) => ({
    ...displayedRow(row(key, value), {
      hasError: false,
      notApplicable: words.notApplicable
    }),
    changeHref: changeAddressOf(pageId)
  })
  return [
    {
      id: 'review-weight-and-temperature',
      title: cardWords.title,
      rows: [
        shown(
          cardWords.grossWeight,
          grossWeight && filled(cardWords.grossWeightValue, { grossWeight }),
          'consignment-gross-weight'
        ),
        shown(
          cardWords.temperature,
          data.storageTemperature,
          'consignment-details'
        )
      ]
    }
  ]
}

const arrivalWithTransitCountries = (arrival, transitCountries, data) =>
  travelsThroughTransitCountries(data)
    ? {
        ...arrival,
        subsections: [
          {
            heading: transitCountries.title,
            rows: transitCountries.rows.map((transitRow) => ({
              ...transitRow,
              changeHref: transitCountries.changeHref
            }))
          }
        ]
      }
    : arrival

function documentsSectionByCommodity(data, words, pageWords, options) {
  const documents = documentCards(data, words.documents, pageWords)
  if (options.showsActionRequired && documents.length === 0) {
    return { id: 'documents', error: words.documents.missing, cards: [] }
  }
  const shownDocuments = documents.length
    ? documents
    : [
        {
          title: filled(words.documents.document, { number: 1 }),
          rows: [row(words.documents.reference, null)]
        }
      ]
  return {
    id: 'documents',
    cards: shownDocuments.map((document, index) =>
      displayedCard(
        {
          ...document,
          id: `review-uploaded-documents-${index + 1}`,
          changeHref: options.changeAddressOf('upload-documents')
        },
        { hasError: false, notApplicable: words.notApplicable }
      )
    )
  }
}

function sectionsByCommodity(ctx, words, pageWords, options) {
  const { data } = ctx
  const cards = shownPartCardsOf(ctx, words, pageWords, options)
  return [
    {
      id: 'about',
      cards: [cards.origin, cards.animalDetails, cards.importReason]
    },
    {
      id: 'goods',
      partsWithoutCards: [cards.commodityDetails, cards.additionalDetails],
      cards: [
        ...goodsWeightAndTemperatureCards(data, words, options),
        ...commodityCardsOf(data, words, pageWords, options)
      ]
    },
    {
      id: 'transport',
      cards: [
        arrivalWithTransitCountries(
          cards.arrival,
          cards.transitCountries,
          data
        ),
        cards.transporter
      ]
    },
    ...(options.includesShipment
      ? [documentsSectionByCommodity(data, words, pageWords, options)]
      : []),
    { id: 'addresses', cards: [cards.roles] },
    ...contactSections(cards, options)
  ]
}

const cardsAndPartsOf = ({ id, partsWithoutCards = [], cards }) => [
  ...partsWithoutCards.map((part) => ({ ...part, id: `review-section-${id}` })),
  ...cards.flatMap((card) => [card, ...(card.speciesBlocks ?? [])])
]

const errorListOf = (sections) =>
  sections
    .flatMap(cardsAndPartsOf)
    .filter(({ hasError }) => hasError)
    .map(({ id, errorMessage }) => ({ text: errorMessage, href: `#${id}` }))

/**
 * The review of a notification's answers: the sections of cards, each card
 * holding its rows and, when its part of the notification is incomplete and
 * errors are shown, its error and its empty rows marked missing; and the list
 * of those errors.
 * @param {object} ctx The page context, whose data holds the answers reviewed.
 * @param {object} options
 * @param {boolean} options.asksForContactAddress Whether the review has a contact address card.
 * @param {'by-part'|'by-commodity'} [options.layout] 'by-part' gives each part of the goods its own card; 'by-commodity' gives each commodity one card holding its species with their identification, puts transit countries inside the arrival card, gives each document its own card and shows a germinal consignment's weight and temperature.
 * @param {object} [options.identificationOptions] The options the journey names species and chooses identification fields with.
 * @param {boolean} [options.showsErrors] Whether incomplete parts show their errors.
 * @param {boolean} [options.includesShipment] Whether the arrival date and the documents are reviewed.
 * @param {boolean} [options.showsActionRequired] Whether missing documents and identification show as needing action.
 * @param {Function} [options.changeAddressOf] Page id to the address of its Change link, or undefined for none.
 */
function reviewOf(ctx, options) {
  const sectionsByLayout = {
    'by-part': sectionsByPart,
    'by-commodity': sectionsByCommodity
  }
  const fullOptions = {
    layout: 'by-part',
    showsErrors: true,
    includesShipment: true,
    showsActionRequired: false,
    changeAddressOf: (pageId) => addressOfPage(ctx.journey, pageId),
    ...Object.fromEntries(
      Object.entries(options).filter(([, value]) => value !== undefined)
    )
  }
  const words = wordsOfPage(ctx.journey, 'review-notification')
  const laidOutSections = sectionsByLayout[fullOptions.layout](
    ctx,
    words,
    otherPageWordsOf(ctx.journey),
    fullOptions
  )
  return {
    sections: laidOutSections.map((section) => ({
      ...section,
      heading: words.sections[section.id]
    })),
    errorList: errorListOf(laidOutSections)
  }
}

module.exports = { reviewOf }
