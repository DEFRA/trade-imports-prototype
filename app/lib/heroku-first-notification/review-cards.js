const addressSections = require('./address-sections')
const commodities = require('../converted-heroku/commodities')
const {
  identificationCards
} = require('../converted-heroku/identification-entries')
const { completenessOf } = require('./notification-completeness')
const { filled } = require('../converted-heroku/filled-text')
const {
  addressOfPage,
  wordsOfPage
} = require('../converted-heroku/journey-pages')
const { listOf, trimmed } = require('../converted-heroku/posted-values')
const {
  certificationPurposeOptionsOf,
  unweanedOptionsOf
} = require('../converted-heroku/additional-animal-details')
const {
  meansOfTransportOptionsOf
} = require('../converted-heroku/arrival-details')
const {
  internalMarketPurposeOptionsOf,
  reasonOptionsOf
} = require('../converted-heroku/reason-for-import')
const { documentTypeOptionsOf } = require('./uploaded-documents')

const titleCased = (text) =>
  text
    .split(/\s+/)
    .filter(Boolean)
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1).toLowerCase())
    .join(' ')

const optionTextOf = (options, value) =>
  options.find((option) => option.value === value)?.text ?? value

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

function displayedCard(card, hasError, notApplicable) {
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

const speciesLabels = (data) =>
  commodities
    .chosenSpeciesIds(data)
    .map((speciesId) => commodities.speciesMatchOf(speciesId)?.species.label)
    .filter(Boolean)
    .map(titleCased)
    .join(', ')

function importReasonRows(data, words, owners) {
  const reasonPageWords = owners.reason
  const followUpRows = {
    'Internal market': [
      row(
        words.purpose,
        optionTextOf(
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
      optionTextOf(reasonOptionsOf(reasonPageWords, data), data.importReason)
    ),
    ...(followUpRows[data.importReason] ?? [])
  ]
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
          row(words.numberOfAnimals, data.numberOfAnimals?.[speciesId]),
          ...(commodity.asksForPackages
            ? [row(words.numberOfPackages, data.numberOfPackages?.[speciesId])]
            : [])
        ]
      }
    ]
  })
}

function speciesCardsOf(data, words, owners, journey) {
  return identificationCards(data, owners.identification).map((card, index) => {
    const name = card.speciesLabel.toLowerCase()
    const errorText =
      card.total >= 1
        ? words.species.errors.identifier
        : words.species.errors.numberOfAnimals
    return {
      kind: 'species',
      modifier: 'app-review-card--species',
      id: `review-species-${index + 1}`,
      title: titleCased(card.speciesLabel),
      changeHref: addressOfPage(journey, 'animal-identification-details'),
      errorMessage: filled(errorText, { species: name }),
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
    }
  })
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

function documentCards(data, words, owners) {
  return (data.uploadedDocuments ?? []).map((document, index) => ({
    title: filled(words.document, { number: index + 1 }),
    rows: [
      row(words.reference, document.documentReference),
      row(
        words.type,
        optionTextOf(
          documentTypeOptionsOf(owners.upload),
          document.documentType
        )
      ),
      row(words.dateOfIssue, document.dateOfIssue),
      row(words.attachment, document.fileName)
    ]
  }))
}

function ownersOf(journey) {
  return {
    reason: wordsOfPage(journey, 'reason-for-import'),
    additional: wordsOfPage(journey, 'additional-animal-details'),
    arrival: wordsOfPage(journey, 'arrival-details'),
    identification: wordsOfPage(journey, 'animal-identification-details'),
    roles: wordsOfPage(journey, 'roles-and-addresses'),
    upload: wordsOfPage(journey, 'upload-documents')
  }
}

function additionalDetailsRows(data, words, owners) {
  return [
    row(
      words.certifiedFor,
      optionTextOf(
        certificationPurposeOptionsOf(owners.additional),
        data.certificationPurpose
      )
    ),
    ...(commodities.asksAboutUnweanedAnimals(data)
      ? [
          row(
            words.unweaned,
            optionTextOf(
              unweanedOptionsOf(owners.additional),
              data.unweanedAnimals
            )
          )
        ]
      : [])
  ]
}

function arrivalRows(data, words, owners) {
  return [
    row(words.portOfEntry, data.portOfEntry),
    row(words.arrivalDate, data.arrivalDateAtPort),
    row(
      words.meansOfTransport,
      optionTextOf(
        meansOfTransportOptionsOf(owners.arrival),
        data.meansOfTransport
      )
    ),
    row(words.transportIdentification, data.transportIdentification),
    row(words.transportDocumentReference, data.transportDocumentReference)
  ]
}

function sectionsOf(ctx, words, owners) {
  const { data, journey } = ctx
  const complete = completenessOf(ctx)
  const card = (id, title, pageId, fields) => ({
    id: `review-${id}`,
    title: words[title].title,
    errorMessage: words[title].error,
    changeHref: addressOfPage(journey, pageId),
    ...fields
  })
  const checked = (value, isComplete) => ({ value, isComplete })
  const cards = {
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
          row(words.animalDetails.species, speciesLabels(data))
        ]
      }),
      complete.commodity
    ),
    importReason: checked(
      card('import-reason', 'importReason', 'reason-for-import', {
        rows: importReasonRows(data, words.importReason, owners)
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
        { rows: additionalDetailsRows(data, words.additionalDetails, owners) }
      ),
      complete.additionalDetails
    ),
    arrival: checked(
      card('arrival-details', 'arrival', 'arrival-details', {
        rows: arrivalRows(data, words.arrival, owners)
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
        documents: documentCards(data, words.documents, owners)
      }),
      true
    ),
    roles: checked(
      card('roles-and-addresses', 'addresses', 'roles-and-addresses', {
        rows: rolesRows(data, owners.roles),
        permanentAddressSection: permanentAddressSection(
          data,
          words.addresses.permanentAddress
        )
      }),
      complete.addresses
    ),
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
  }
  const shown = ({ value, isComplete }) =>
    displayedCard(value, !isComplete, words.notApplicable)
  const speciesCards = speciesCardsOf(data, words, owners, journey).map(
    (speciesCard) =>
      displayedCard(speciesCard, speciesCard.hasError, words.notApplicable)
  )
  return [
    {
      id: 'about',
      cards: [cards.origin, cards.animalDetails, cards.importReason].map(shown)
    },
    {
      id: 'goods',
      cards: [
        shown(cards.commodityDetails),
        ...speciesCards,
        shown(cards.additionalDetails)
      ]
    },
    {
      id: 'transport',
      cards: [
        shown(cards.arrival),
        ...(data.needsTransitCountries ? [shown(cards.transitCountries)] : []),
        shown(cards.transporter)
      ]
    },
    { id: 'documents', cards: [shown(cards.documents)] },
    { id: 'addresses', cards: [shown(cards.roles)] },
    { id: 'contact', cards: [shown(cards.contactAddress)] }
  ]
}

/**
 * The review of the notification: the sections of cards, each card holding
 * its rows and, when its part of the notification is incomplete, its error
 * and its empty rows marked missing; and the list of those errors.
 */
function reviewOf(ctx) {
  const words = wordsOfPage(ctx.journey, 'review-notification')
  const sections = sectionsOf(ctx, words, ownersOf(ctx.journey)).map(
    (section) => ({ ...section, heading: words.sections[section.id] })
  )
  const errorList = sections
    .flatMap(({ cards }) => cards)
    .filter(({ hasError }) => hasError)
    .map(({ id, errorMessage }) => ({ text: errorMessage, href: `#${id}` }))
  return { sections, errorList }
}

module.exports = { reviewOf }
