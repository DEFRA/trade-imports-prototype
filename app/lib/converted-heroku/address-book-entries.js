const realData = require('./real-data')
const { readHerokuOnlyData } = require('./heroku-only-data')
const { manualFieldsOf } = require('./address-search')
const { typesOf } = require('./consignment-addresses')
const { filled } = require('./filled-text')
const { trimmed } = require('./posted-values')
const { sentenceCasedName } = require('./success-banner')

const splitIntoParts = (addressLines) =>
  addressLines
    .flatMap((line) => line.split(','))
    .map((part) => part.trim())
    .filter(Boolean)

function recordOf(source) {
  return {
    id: source.id,
    name: source.name,
    types: typesOf(source),
    typeLabel: source.typeLabel,
    approvalNumber: source.approvalNumber ?? '',
    addressLines: source.addressLines,
    country: source.country,
    details: manualFieldsOf(source)
  }
}

function transporterRecordOf(transporter) {
  const parts = splitIntoParts([transporter.address])
  const country = parts.at(-1) ?? ''
  return recordOf({
    id: transporter.id,
    name: transporter.name,
    types: ['transporter'],
    typeLabel: transporter.type,
    approvalNumber: transporter.approvalNumber,
    addressLines: parts,
    country,
    telephone: transporter.telephone,
    email: transporter.email
  })
}

const baseRecords = () => [
  ...realData.parties().map(recordOf),
  ...readHerokuOnlyData('contact-addresses').map((contact) =>
    recordOf({ ...contact, types: ['contact'] })
  ),
  ...realData.transporters().map(transporterRecordOf),
  ...readHerokuOnlyData('branch-addresses').map((branch, index) =>
    recordOf({ ...branch, id: `prototype-${index + 1}` })
  )
]

function entryOf(record, words) {
  const typeLabels = record.types.map((type) => words.addressTypeLabels[type])
  const typeLabel = record.typeLabel ?? typeLabels.join(', ')
  const address = record.addressLines.join(', ')
  return {
    ...record,
    typeLabel,
    address,
    searchText: [
      record.name,
      typeLabel,
      ...typeLabels,
      address,
      record.approvalNumber,
      record.country
    ]
      .filter(Boolean)
      .join(' ')
      .toLowerCase()
  }
}

/**
 * The address book: the entries added in this notification, then the base
 * entries the session has not deleted, each with the session's update.
 */
function addressBookEntries(data, words) {
  const deletedIds = new Set(data.addressBookDeletedAddressIds ?? [])
  const updates = data.addressBookUpdatedEntries ?? {}
  const base = baseRecords()
    .filter(({ id }) => !deletedIds.has(id))
    .map((record) => ({ ...record, ...updates[record.id] }))
  return [...(data.addressBookAddedAddresses ?? []), ...base].map((record) =>
    entryOf(record, words)
  )
}

/**
 * The address with this id among the address book entries and the address
 * search addresses, and whether it is an address book entry.
 */
function findViewableAddress(data, words, addressId) {
  const entry = addressBookEntries(data, words).find(
    ({ id }) => id === addressId
  )
  if (entry) {
    return { entry, isEntry: true }
  }
  const other = [
    ...baseRecords(),
    ...(data.addedTransporters ?? []).map((transporter) =>
      transporterRecordOf(transporter)
    )
  ].find(({ id }) => id === addressId)
  return other ? { entry: entryOf(other, words), isEntry: false } : undefined
}

function pageHrefOf(basePath, extraQuery, { search, type }, pageNumber) {
  const query = new URLSearchParams(
    Object.entries({
      ...extraQuery,
      search,
      type,
      page: pageNumber > 1 ? pageNumber : ''
    })
      .filter(([, value]) => value)
      .map(([name, value]) => [name, String(value)])
  ).toString()
  return query ? `${basePath}?${query}` : basePath
}

/**
 * The page of entries the filter leaves: those of the type, then those
 * matching the search text, with the results range and the links to the
 * other pages, each carrying the extraQuery names and values as well.
 */
function listedEntries(
  entries,
  { search, type, page },
  { basePath, words, extraQuery = {} }
) {
  const pageSize = 8
  const filter = { search: trimmed(search), type: trimmed(type) }
  const matching = entries.filter(
    (entry) =>
      (!filter.type || entry.types.includes(filter.type)) &&
      (!filter.search || entry.searchText.includes(filter.search.toLowerCase()))
  )
  const pageCount = Math.max(1, Math.ceil(matching.length / pageSize))
  const current = Math.min(
    Math.max(1, Number.parseInt(page, 10) || 1),
    pageCount
  )
  const start = (current - 1) * pageSize
  const rows = matching.slice(start, start + pageSize)
  const hrefOf = (number) => pageHrefOf(basePath, extraQuery, filter, number)
  return {
    rows,
    resultsText: matching.length
      ? filled(words.resultsText, {
          from: start + 1,
          to: start + rows.length,
          total: matching.length
        })
      : words.noResults,
    pagination:
      pageCount > 1
        ? {
            items: Array.from({ length: pageCount }, (_, index) => ({
              number: String(index + 1),
              href: hrefOf(index + 1),
              current: index + 1 === current
            })),
            previous:
              current > 1
                ? { href: hrefOf(current - 1), text: words.previous }
                : null,
            next:
              current < pageCount
                ? { href: hrefOf(current + 1), text: words.next }
                : null
          }
        : { items: null, previous: null, next: null }
  }
}

/**
 * The non-empty lines of a manual address: its two address lines, then its
 * town, county and postcode, each on its own line, or joined into one line
 * with `placeOnOneLine`.
 */
function addressLinesOf(
  { addressLine1, addressLine2, townOrCity, county, postcode },
  { placeOnOneLine = false } = {}
) {
  const placeParts = [townOrCity, county, postcode].filter(Boolean)
  const placeLines = placeOnOneLine ? [placeParts.join(', ')] : placeParts
  return [addressLine1, addressLine2, ...placeLines].filter(Boolean)
}

const fieldsOfManualAddress = (manualAddress) => ({
  name: manualAddress.nameOrOrganisation,
  addressLines: addressLinesOf(manualAddress),
  country: manualAddress.country,
  details: manualAddress
})

const recordOfManualAddress = ({ id, types, typeLabel, manualAddress }) => ({
  id,
  types,
  typeLabel,
  ...fieldsOfManualAddress(manualAddress)
})

function addEntry(data, record) {
  data.addressBookAddedAddresses = [
    record,
    ...(data.addressBookAddedAddresses ?? [])
  ]
}

/**
 * Replaces the entry's address with the manual address, and its types and
 * type label with those given, else keeping its own: an added entry in
 * place, a base entry as a session update.
 */
function changeEntry(
  data,
  addressId,
  manualAddress,
  { types, typeLabel } = {}
) {
  const changes = {
    ...fieldsOfManualAddress(manualAddress),
    ...(types ? { types, typeLabel } : {})
  }
  const added = data.addressBookAddedAddresses ?? []
  if (added.some(({ id }) => id === addressId)) {
    data.addressBookAddedAddresses = added.map((record) =>
      record.id === addressId ? { ...record, ...changes } : record
    )
    return
  }
  data.addressBookUpdatedEntries = {
    ...data.addressBookUpdatedEntries,
    [addressId]: changes
  }
}

function deleteEntry(data, addressId) {
  const added = data.addressBookAddedAddresses ?? []
  if (added.some(({ id }) => id === addressId)) {
    data.addressBookAddedAddresses = added.filter(({ id }) => id !== addressId)
    return
  }
  data.addressBookDeletedAddressIds = [
    ...(data.addressBookDeletedAddressIds ?? []),
    addressId
  ]
}

/**
 * The banner's message for a change to the address book: an added name as
 * given, an updated or deleted name with its first letter upper case and the
 * rest lower case, and the page's words for no name.
 */
function successMessageOf(words, { kind, name }) {
  const shownName = kind === 'added' ? trimmed(name) : sentenceCasedName(name)
  return shownName
    ? filled(words.banner[kind], { name: shownName })
    : words.banner[`${kind}WithoutName`]
}

module.exports = {
  addressBookEntries,
  addressLinesOf,
  addEntry,
  changeEntry,
  deleteEntry,
  findViewableAddress,
  listedEntries,
  recordOfManualAddress,
  successMessageOf
}
