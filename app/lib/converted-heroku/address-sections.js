const { addressLinesOf } = require('./address-book-entries')
const { readHerokuOnlyData } = require('./heroku-only-data')
const commodities = require('./commodities')
const { addressOfPage } = require('./journey-pages')
const { pickerAddressOfSection } = require('./picker-address')
const { trimmed } = require('./posted-values')

const SECTIONS = [
  {
    id: 'place-of-origin',
    kind: 'address',
    types: ['place-of-origin'],
    addressKey: 'placeOfOriginAddress',
    addressIdKey: 'placeOfOriginAddressId'
  },
  {
    id: 'consignor-or-exporter',
    kind: 'address',
    types: ['consignor-or-exporter', 'consignor', 'exporter'],
    addressKey: 'consignorAddress',
    addressIdKey: 'consignorAddressId',
    copiesFrom: 'place-of-origin'
  },
  {
    id: 'consignee',
    kind: 'address',
    types: ['consignee'],
    addressKey: 'consigneeAddress',
    addressIdKey: 'consigneeAddressId'
  },
  {
    id: 'importer',
    kind: 'address',
    types: ['importer'],
    addressKey: 'importerAddress',
    addressIdKey: 'importerAddressId',
    copiesFrom: 'consignee'
  },
  {
    id: 'place-of-destination',
    kind: 'address',
    types: ['place-of-destination'],
    addressKey: 'placeOfDestinationAddress',
    addressIdKey: 'placeOfDestinationAddressId',
    copiesFrom: 'consignee'
  },
  { id: 'cph', kind: 'cph', pageId: 'cph-number', valueKey: 'cphNumber' },
  {
    id: 'permanent-address',
    kind: 'permanent-address',
    pageId: 'permanent-address-animals',
    addressKey: 'permanentAddress',
    addressIdKey: 'permanentAddressId'
  }
]

const sectionNamed = (sectionId) => SECTIONS.find(({ id }) => id === sectionId)

const addressSectionNamed = (sectionId) =>
  SECTIONS.find(({ id, kind }) => id === sectionId && kind === 'address')

const copyActionOf = ({ copiesFrom, id }) => `same-as-${copiesFrom}:${id}`

const COPY_ACTION = new RegExp(
  `^same-as-(${[...new Set(SECTIONS.map(({ copiesFrom }) => copiesFrom).filter(Boolean))].join('|')}):(.+)$`
)

function parseCopyAction(action) {
  const [, sourceSectionId, sectionId] = COPY_ACTION.exec(action) ?? []
  return sourceSectionId ? { sectionId, sourceSectionId } : undefined
}

const REMOVE_ACTION_PREFIX = 'remove-address:'

const removeActionOf = ({ id }) => `${REMOVE_ACTION_PREFIX}${id}`

/**
 * The id of the section a posted remove action names, or nothing when the
 * action is not a remove action.
 */
function sectionIdRemovedBy(action) {
  return action.startsWith(REMOVE_ACTION_PREFIX)
    ? action.slice(REMOVE_ACTION_PREFIX.length)
    : undefined
}

const commodityCodesOf = (data) => [
  ...new Set(
    commodities
      .chosenSpeciesIds(data)
      .map((speciesId) => commodities.speciesMatchOf(speciesId)?.commodity.code)
      .filter(Boolean)
  )
]

const sectionIdsOfCommodityCode = (commodityCode) => {
  const { byCommodityCode, default: defaultIds } = readHerokuOnlyData(
    'consignment-address-section-ids-by-commodity-code'
  )
  return byCommodityCode[commodityCode] ?? defaultIds
}

/**
 * The address sections the chosen commodities ask for, in the order the page
 * lists them.
 */
function shownSections(data) {
  const codes = commodityCodesOf(data)
  const shownIds = new Set(
    (codes.length ? codes : ['']).flatMap(sectionIdsOfCommodityCode)
  )
  const asksForPermanentAddress =
    commodities.speciesAskingForPermanentAddress(data).length > 0
  return SECTIONS.filter(
    (section) =>
      shownIds.has(section.id) &&
      (section.kind !== 'permanent-address' || asksForPermanentAddress)
  )
}

/**
 * An address as the page shows it: its name and its lines, the last line
 * ending with the country. Nothing for an address with no name.
 */
function formatAddress(address) {
  if (!address?.name) {
    return null
  }
  const lines = [...(address.addressLines ?? [])]
  if (address.country && lines.length) {
    lines[lines.length - 1] = `${lines[lines.length - 1]}, ${address.country}`
  } else if (address.country) {
    lines.push(address.country)
  }
  return { name: address.name, lines }
}

function stateOfPermanentAddress(data, section, journey) {
  const href = addressOfPage(journey, section.pageId)
  const summary = data.permanentAddressSummary
  const selectedAddress = formatAddress(data[section.addressKey])
  if (summary) {
    return { href, selectedAddressSummary: summary, changeHref: href }
  }
  return selectedAddress
    ? { href, selectedAddress, changeHref: href }
    : { href }
}

function stateOfAddress(data, section, journey) {
  const href = pickerAddressOfSection(journey, section.id)
  const selectedAddress = formatAddress(data[section.addressKey])
  if (selectedAddress) {
    return { href, selectedAddress, changeHref: href }
  }
  if (section.copiesFrom && data[sectionNamed(section.copiesFrom).addressKey]) {
    return {
      href,
      copyFrom: section.copiesFrom,
      copyAction: copyActionOf(section)
    }
  }
  return { href }
}

function stateOfCph(data, section, journey) {
  const href = addressOfPage(journey, section.pageId)
  const selectedCphNumber = trimmed(data[section.valueKey])
  return selectedCphNumber
    ? { href, selectedCphNumber, changeHref: href }
    : { href }
}

function stateOf(data, section, journey) {
  if (section.kind === 'cph') {
    return stateOfCph(data, section, journey)
  }
  return section.kind === 'permanent-address'
    ? stateOfPermanentAddress(data, section, journey)
    : stateOfAddress(data, section, journey)
}

function withRemoveAction(state, section) {
  return state.changeHref
    ? { ...state, removeAction: removeActionOf(section) }
    : state
}

/**
 * The sections to show, each with the words the page file gives its id and
 * what the session holds for it: the chosen address, summary or CPH number,
 * where to add or change it, the action that copies another section's
 * address and, when the page offers removal, the action that removes what a
 * section holds.
 * @param {object} journey
 * @param {object} data
 * @param {object} sectionWords
 * @param {object} [options]
 * @param {boolean} [options.offersRemove] Whether a section holding an answer offers to remove it.
 */
function sectionStates(
  journey,
  data,
  sectionWords,
  { offersRemove = false } = {}
) {
  return shownSections(data).map((section) => {
    const state = stateOf(data, section, journey)
    return {
      id: section.id,
      ...sectionWords[section.id],
      ...(offersRemove ? withRemoveAction(state, section) : state)
    }
  })
}

/**
 * Clears what the section holds: its address and address id, or its CPH
 * number, and for the permanent address every animal's address too. Returns
 * whether the section exists.
 */
function removeFromSection(data, sectionId) {
  const section = sectionNamed(sectionId)
  if (!section) {
    return false
  }
  if (section.kind === 'cph') {
    data[section.valueKey] = null
    return true
  }
  data[section.addressKey] = null
  data[section.addressIdKey] = null
  if (section.kind === 'permanent-address') {
    data.permanentAddressSameAsDestination = null
    data.permanentAddressSummary = null
    data.permanentAnimalAddresses = {}
  }
  return true
}

/**
 * The animals that need a permanent address, each with the key its address is
 * saved under.
 */
const permanentAddressAnimals = (data) =>
  commodities.speciesAskingForPermanentAddress(data).flatMap((speciesId) =>
    Array.from(
      { length: commodities.numberOfAnimalsOfSpecies(data, speciesId) },
      (_, index) => ({
        speciesId,
        number: index + 1,
        key: `${speciesId}:${index}`
      })
    )
  )

function isPermanentAddressComplete(data, section) {
  if (data.permanentAddressSameAsDestination === 'yes') {
    return Boolean(data[section.addressKey]?.name)
  }
  if (data.permanentAddressSameAsDestination === 'no') {
    const animals = permanentAddressAnimals(data)
    return (
      animals.length > 0 &&
      animals.every(({ key }) =>
        Boolean(data.permanentAnimalAddresses?.[key]?.address?.name)
      )
    )
  }
  return false
}

/**
 * Whether the section holds what it asks for: a named address, a CPH number
 * or a permanent address for each animal that needs one.
 */
function isSectionComplete(data, section) {
  if (section.kind === 'cph') {
    return trimmed(data[section.valueKey]) !== ''
  }
  if (section.kind === 'permanent-address') {
    return isPermanentAddressComplete(data, section)
  }
  return Boolean(data[section.addressKey]?.name)
}

const areAllSectionsComplete = (data) =>
  shownSections(data).every((section) => isSectionComplete(data, section))

/**
 * Writes an address record's name, lines, country and id into the section's
 * stored address and address id.
 */
function storeAddressInSection(answers, sectionId, address) {
  const section = sectionNamed(sectionId)
  answers[section.addressIdKey] = address.id
  answers[section.addressKey] = {
    name: address.name,
    addressLines: [...(address.addressLines ?? [])],
    country: address.country
  }
}

/**
 * Writes an address entered on a section's add address page into the
 * section: its name, its first two lines, then its town, county and
 * postcode as one line, its country and the id given.
 */
function storeEnteredAddressInSection(
  answers,
  sectionId,
  { id, manualAddress }
) {
  storeAddressInSection(answers, sectionId, {
    id,
    name: manualAddress.nameOrOrganisation,
    addressLines: addressLinesOf(manualAddress, { placeOnOneLine: true }),
    country: manualAddress.country
  })
}

/**
 * Copies the address of the section it copies from into the section, and
 * returns whether there was one to copy.
 */
function copyAddressInto(data, sectionId, sourceSectionId) {
  const section = sectionNamed(sectionId)
  if (section?.copiesFrom !== sourceSectionId) {
    return false
  }
  const source = sectionNamed(sourceSectionId)
  const address = data[source.addressKey]
  if (!address) {
    return false
  }
  storeAddressInSection(data, sectionId, {
    ...address,
    id: data[source.addressIdKey]
  })
  return true
}

module.exports = {
  addressSectionNamed,
  shownSections,
  sectionStates,
  formatAddress,
  permanentAddressAnimals,
  isSectionComplete,
  areAllSectionsComplete,
  copyAddressInto,
  storeAddressInSection,
  storeEnteredAddressInSection,
  parseCopyAction,
  sectionIdRemovedBy,
  removeFromSection
}
