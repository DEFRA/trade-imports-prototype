const { readHerokuOnlyData } = require('../converted-heroku/heroku-only-data')
const commodities = require('./commodities')
const { trimmed } = require('./posted-values')

const SECTIONS = [
  {
    id: 'place-of-origin',
    kind: 'address',
    path: '/place-of-origin',
    addressKey: 'placeOfOriginAddress',
    addressIdKey: 'placeOfOriginAddressId'
  },
  {
    id: 'consignor-or-exporter',
    kind: 'address',
    path: '/consignor-or-exporter',
    addressKey: 'consignorAddress',
    addressIdKey: 'consignorAddressId',
    copiesFrom: 'place-of-origin'
  },
  {
    id: 'consignee',
    kind: 'address',
    path: '/consignee',
    addressKey: 'consigneeAddress',
    addressIdKey: 'consigneeAddressId'
  },
  {
    id: 'importer',
    kind: 'address',
    path: '/importer',
    addressKey: 'importerAddress',
    addressIdKey: 'importerAddressId',
    copiesFrom: 'consignee'
  },
  {
    id: 'place-of-destination',
    kind: 'address',
    path: '/place-of-destination',
    addressKey: 'placeOfDestinationAddress',
    addressIdKey: 'placeOfDestinationAddressId',
    copiesFrom: 'consignee'
  },
  { id: 'cph', kind: 'cph', path: '/cph-number', valueKey: 'cphNumber' },
  {
    id: 'permanent-address',
    kind: 'permanent-address',
    path: '/permanent-address',
    pathWhenNotDestination: '/permanent-address/select',
    addressKey: 'permanentAddress'
  }
]

const sectionNamed = (sectionId) => SECTIONS.find(({ id }) => id === sectionId)

const copyActionOf = ({ copiesFrom, id }) => `same-as-${copiesFrom}:${id}`

const COPY_ACTION = new RegExp(
  `^same-as-(${[...new Set(SECTIONS.map(({ copiesFrom }) => copiesFrom).filter(Boolean))].join('|')}):(.+)$`
)

function parseCopyAction(action) {
  const [, sourceSectionId, sectionId] = COPY_ACTION.exec(action) ?? []
  return sourceSectionId ? { sectionId, sourceSectionId } : undefined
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

const permanentAddressChangePath = (data, section) =>
  data.permanentAddressSameAsDestination === 'no'
    ? section.pathWhenNotDestination
    : section.path

function stateOfPermanentAddress(data, section) {
  const href = permanentAddressChangePath(data, section)
  const summary = data.permanentAddressSummary
  const selectedAddress = formatAddress(data[section.addressKey])
  if (summary) {
    return { href, selectedAddressSummary: summary, changeHref: href }
  }
  return selectedAddress
    ? { href, selectedAddress, changeHref: href }
    : { href }
}

function stateOfAddress(data, section) {
  const selectedAddress = formatAddress(data[section.addressKey])
  if (selectedAddress) {
    return { href: section.path, selectedAddress, changeHref: section.path }
  }
  if (section.copiesFrom && data[sectionNamed(section.copiesFrom).addressKey]) {
    return {
      href: section.path,
      copyFrom: section.copiesFrom,
      copyAction: copyActionOf(section)
    }
  }
  return { href: section.path }
}

function stateOf(data, section) {
  if (section.kind === 'cph') {
    const selectedCphNumber = trimmed(data[section.valueKey])
    return selectedCphNumber
      ? { href: section.path, selectedCphNumber, changeHref: section.path }
      : { href: section.path }
  }
  return section.kind === 'permanent-address'
    ? stateOfPermanentAddress(data, section)
    : stateOfAddress(data, section)
}

/**
 * The sections to show, each with the words the page file gives its id and
 * what the session holds for it: the chosen address, summary or CPH number,
 * where to add or change it, and the action that copies another section's
 * address.
 */
const sectionStates = (data, sectionWords) =>
  shownSections(data).map((section) => ({
    id: section.id,
    ...sectionWords[section.id],
    ...stateOf(data, section)
  }))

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
  data[section.addressIdKey] = data[source.addressIdKey]
  data[section.addressKey] = {
    name: address.name,
    addressLines: [...(address.addressLines ?? [])],
    country: address.country
  }
  return true
}

module.exports = {
  shownSections,
  sectionStates,
  formatAddress,
  permanentAddressAnimals,
  isSectionComplete,
  areAllSectionsComplete,
  copyAddressInto,
  parseCopyAction
}
