const fs = require('fs')
const path = require('path')

const ANIMALS_DATA_DIR = path.join(__dirname, '..', '..', 'data', 'animals')

const HEROKU_TYPE_OF_ROLE = {
  CONSIGNOR: 'consignor',
  PLACE_OF_ORIGIN: 'place-of-origin',
  CONSIGNEE: 'consignee',
  IMPORTER: 'importer',
  PLACE_OF_DESTINATION: 'place-of-destination'
}

const TAG_CLASS_OF_STATUS = {
  Approved: 'govuk-tag--green',
  New: 'app-transporter-table__tag--new'
}

const readSynced = (file, { dataDir = ANIMALS_DATA_DIR } = {}) => {
  const target = path.join(dataDir, file)
  try {
    return JSON.parse(fs.readFileSync(target, 'utf8'))
  } catch (error) {
    throw new Error(`Could not read the synced data file ${target}`, {
      cause: error
    })
  }
}

const addressTextOf = (address, parts) =>
  parts
    .map((part) => address[part])
    .filter(Boolean)
    .join(', ')

const transporterAddressText = (address) =>
  addressTextOf(address, [
    'addressLine1',
    'addressLine2',
    'addressLine3',
    'townOrCity',
    'county',
    'postcode',
    'country'
  ])

const transporters = (options) =>
  readSynced('transporters.json', options).map((transporter) => ({
    id: transporter.id,
    name: transporter.name,
    address: transporterAddressText(transporter.address),
    approvalNumber: transporter.approvalNumber ?? '',
    type: transporter.type,
    status: transporter.status,
    statusTagClass: TAG_CLASS_OF_STATUS[transporter.status],
    ...(transporter.address.phone && { telephone: transporter.address.phone }),
    ...(transporter.address.email && { email: transporter.address.email })
  }))

const herokuTypeOfRole = (role) => {
  const type = HEROKU_TYPE_OF_ROLE[role]
  if (!type) {
    throw new Error(`The synced address book has the unknown role ${role}`)
  }
  return type
}

const parties = (options) =>
  readSynced('address-book.json', options).map((record) => ({
    id: record.id,
    name: record.name,
    types: record.roles.map(herokuTypeOfRole),
    addressLines: [
      record.address.addressLine1,
      record.address.townOrCity,
      record.address.postcode
    ].filter(Boolean),
    country: record.address.country,
    email: record.address.email,
    telephone: record.address.phone
  }))

const partyWithRole = (type, options) => {
  const party = parties(options).find((candidate) =>
    candidate.types.includes(type)
  )
  if (!party) {
    throw new Error(`No synced address book record carries the role ${type}`)
  }
  return party
}

const firstApprovedTransporter = (options) => {
  const transporter = transporters(options).find(
    (candidate) => candidate.status === 'Approved'
  )
  if (!transporter) {
    throw new Error('No synced transporter is approved')
  }
  return transporter
}

const originCountryOptions = (options) =>
  readSynced('origin-country-labels.json', options).map(({ name }) => ({
    label: name,
    value: name,
    parent: null
  }))

const portsOfEntry = (options) =>
  readSynced('ports-of-entry.json', options).map(({ name, code }) => ({
    name,
    code
  }))

const firstAirportName = (options) => {
  const airport = readSynced('ports-of-entry.json', options).find(
    ({ type }) => type === 'airport'
  )
  if (!airport) {
    throw new Error('No synced port of entry is an airport')
  }
  return airport.name
}

const speciesIdOf = (commodityId, latinName) =>
  `${commodityId}-${latinName
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')}`

const withoutRepeats = (terms) => {
  const seen = new Set()
  return terms.filter((term) => {
    const key = term.toLowerCase()
    if (seen.has(key)) {
      return false
    }
    seen.add(key)
    return true
  })
}

const herokuSpeciesOf = (commodityId, row, syncedSpecies) => {
  const speciesByLatinName = new Map()
  for (const species of syncedSpecies) {
    if (!speciesByLatinName.has(species.latinName)) {
      speciesByLatinName.set(species.latinName, species)
    }
  }
  return [...speciesByLatinName.values()].map(({ latinName, commonName }) => {
    const id = speciesIdOf(commodityId, latinName)
    const own = row?.species.find((species) => species.id === id)
    return {
      id,
      label: latinName,
      commonName,
      searchTerms: withoutRepeats([commonName, ...(own?.searchTerms ?? [])])
    }
  })
}

const rowMatchesGroup = (row, group) =>
  row.code === group.code || (row.tariffCodes ?? []).includes(group.code)

const mergeCommodityGroups = ({ rows, groups, shapeAddedRow }) => {
  const rowsOfGroup = new Map(
    groups.map((group) => [
      group,
      rows.filter((row) => rowMatchesGroup(row, group))
    ])
  )
  const groupsOnlyFor = (row) => {
    const matched = groups.filter((group) =>
      rowsOfGroup.get(group).includes(row)
    )
    return matched.every((group) => rowsOfGroup.get(group).length === 1)
      ? matched
      : []
  }
  const merged = rows.map((row) => {
    const groupsForRow = groupsOnlyFor(row)
    return groupsForRow.length === 0
      ? row
      : {
          ...row,
          species: herokuSpeciesOf(
            row.id,
            row,
            groupsForRow.flatMap((group) => group.species)
          )
        }
  })
  const added = groups
    .filter((group) => rowsOfGroup.get(group).length === 0)
    .map((group) =>
      shapeAddedRow({
        id: group.code,
        name: group.code,
        code: group.code,
        searchTerms: [],
        species: herokuSpeciesOf(group.code, undefined, group.species)
      })
    )
  return [...merged, ...added]
}

const liveAnimalCommodities = ({ rows, shapeAddedRow }, options) =>
  mergeCommodityGroups({
    rows,
    groups: readSynced('live-animals/commodity-groups.json', options),
    shapeAddedRow
  })

const germinalCommodities = ({ rows, shapeAddedRow }, options) =>
  mergeCommodityGroups({
    rows,
    groups: readSynced('germinal-products/commodity-groups.json', options),
    shapeAddedRow
  })

module.exports = {
  transporters,
  parties,
  partyWithRole,
  firstApprovedTransporter,
  originCountryOptions,
  portsOfEntry,
  firstAirportName,
  mergeCommodityGroups,
  liveAnimalCommodities,
  germinalCommodities
}
