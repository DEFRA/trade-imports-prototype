const realData = require('./real-data')
const { readHerokuOnlyData } = require('./heroku-only-data')
const { manualFieldsOf } = require('./address-search')
const { typesOf } = require('./consignment-addresses')
const { filled } = require('./filled-text')
const { trimmed } = require('./posted-values')
const { sentenceCasedName } = require('./success-banner')
const { multiUseCategoryOfType, usesOfTypes } = require('./address-categories')

const TYPES_ADDED_BY_CHOICE_KEY = 'addressTypesAddedByChoice'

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
 * The key two records share when they hold the same name, address and
 * country within one group, ignoring case and surrounding spaces.
 *
 * @param {{ name: string, addressLines: string[], country: string }} record the record
 * @param {string} groupValue the group the record is keyed within
 * @returns {string}
 */
const sameAddressKeyOf = (record, groupValue) =>
  [groupValue, record.name, record.addressLines.join(','), record.country]
    .map((part) =>
      String(part ?? '')
        .trim()
        .toLowerCase()
    )
    .join('|')

function recordsMergedBySameAddress(records) {
  const mergedByKey = new Map()
  const merged = []
  for (const record of records) {
    const category = multiUseCategoryOfType(record.types[0])
    const key = category ? sameAddressKeyOf(record, category.value) : ''
    const earlier = mergedByKey.get(key)
    if (earlier) {
      earlier.types.push(...record.types)
      continue
    }
    const copy = { ...record, types: [...record.types], mergesTypes: !!key }
    if (key) {
      mergedByKey.set(key, copy)
    }
    merged.push(copy)
  }
  return merged
}

function typesAsUses(record) {
  return { ...record, types: usesOfTypes(record.types), typeLabel: undefined }
}

function withTypesAddedByChoice(record, typesAddedById) {
  return {
    ...record,
    types: usesOfTypes([...record.types, ...(typesAddedById[record.id] ?? [])])
  }
}

function recordsWithMergedTypes(records, data) {
  const typesAddedById = data[TYPES_ADDED_BY_CHOICE_KEY] ?? {}
  return recordsMergedBySameAddress(records).map(
    ({ mergesTypes, ...record }) =>
      mergesTypes
        ? withTypesAddedByChoice(typesAsUses(record), typesAddedById)
        : record
  )
}

/**
 * The address book: the entries added in this notification, then the base
 * entries the session has not deleted, each with the session's update.
 *
 * @param {object} data the session data
 * @param {object} words the page's words
 * @param {object} [options]
 * @param {boolean} [options.mergesAddressTypes] Lists the entries of one multi-use category with the same name, address and country as one entry, keeping the first one's id, with all their types, each type as the use it stands for, and the types the session added to it by choosing it.
 * @returns {object[]}
 */
function addressBookEntries(data, words, { mergesAddressTypes = false } = {}) {
  const deletedIds = new Set(data.addressBookDeletedAddressIds ?? [])
  const updates = data.addressBookUpdatedEntries ?? {}
  const base = baseRecords()
    .filter(({ id }) => !deletedIds.has(id))
    .map((record) => ({ ...record, ...updates[record.id] }))
  const records = [...(data.addressBookAddedAddresses ?? []), ...base]
  return (
    mergesAddressTypes ? recordsWithMergedTypes(records, data) : records
  ).map((record) => entryOf(record, words))
}

/**
 * Adds the address type to the types the session gave the address book entry
 * by choosing it.
 *
 * @param {object} data the session data
 * @param {string} addressId the address book entry's id
 * @param {string} type the address type added
 */
function addTypeByChoice(data, addressId, type) {
  const typesAddedById = data[TYPES_ADDED_BY_CHOICE_KEY] ?? {}
  data[TYPES_ADDED_BY_CHOICE_KEY] = {
    ...typesAddedById,
    [addressId]: [...(typesAddedById[addressId] ?? []), type]
  }
}

/**
 * The address with this id among the address book entries and the address
 * search addresses, and whether it is an address book entry.
 *
 * @param {object} data the session data
 * @param {object} words the page's words
 * @param {string} addressId the address's id
 * @param {object} [options]
 * @param {boolean} [options.mergesAddressTypes] Searches the address book entries as `addressBookEntries` lists them with the same option.
 * @returns {{ entry: object, isEntry: boolean }|undefined}
 */
function findViewableAddress(
  data,
  words,
  addressId,
  { mergesAddressTypes = false } = {}
) {
  const entry = addressBookEntries(data, words, { mergesAddressTypes }).find(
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

const filledValuesOf = (values) =>
  Object.fromEntries(Object.entries(values).filter(([, value]) => value))

function pageHrefOf(basePath, extraQuery, { search, type }, pageNumber) {
  const query = new URLSearchParams(
    Object.entries({
      ...filledValuesOf(extraQuery),
      ...filledValuesOf({
        search,
        type,
        page: pageNumber > 1 ? pageNumber : ''
      })
    }).map(([name, value]) => [name, String(value)])
  ).toString()
  return query ? `${basePath}?${query}` : basePath
}

/**
 * Whether the entry's search text holds the search, ignoring case. Every
 * entry matches an empty search.
 *
 * @param {{ searchText: string }} entry the entry
 * @param {string} search the search text
 * @returns {boolean}
 */
const matchesSearch = (entry, search) =>
  !search || entry.searchText.includes(search.toLowerCase())

const resultsWordsOf = ({ results }, total) =>
  total === 1 ? results.one : results.other

/**
 * The page of entries the filter leaves: those of the type, then those
 * matching the search text, with the results range and the links to the
 * other pages, each carrying the extraQuery names and values as well. A
 * single result reads `words.results.one`, any other count
 * `words.results.other`.
 *
 * @param {object[]} entries the entries
 * @param {{ search?: string, type?: string, page?: string }} filter the search, the type and the page asked for
 * @param {object} options
 * @param {string} options.basePath the page's address
 * @param {object} options.words the results words, and the previous and next link words when set
 * @param {object} [options.extraQuery] query names and values each page link carries
 * @param {number} [options.pageSize] the entries a page holds, 8 unless set
 * @returns {{ rows: object[], resultsText: string, pagination: object }}
 */
function listedEntries(
  entries,
  { search, type, page },
  { basePath, words, extraQuery = {}, pageSize = 8 }
) {
  const filter = { search: trimmed(search), type: trimmed(type) }
  const matching = entries.filter(
    (entry) =>
      (!filter.type || entry.types.includes(filter.type)) &&
      matchesSearch(entry, filter.search)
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
      ? filled(resultsWordsOf(words, matching.length), {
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

const fieldsOfManualAddress = (manualAddress, { placeOnOneLine } = {}) => ({
  name: manualAddress.nameOrOrganisation,
  addressLines: addressLinesOf(manualAddress, { placeOnOneLine }),
  country: manualAddress.country,
  details: manualAddress
})

const recordOfManualAddress = ({
  id,
  types,
  typeLabel,
  manualAddress,
  placeOnOneLine
}) => ({
  id,
  types,
  typeLabel,
  ...fieldsOfManualAddress(manualAddress, { placeOnOneLine })
})

function addEntry(data, record) {
  data.addressBookAddedAddresses = [
    record,
    ...(data.addressBookAddedAddresses ?? [])
  ]
}

/**
 * Adds the transporter to the address book as a transporter entry, with the
 * details it was added with.
 *
 * @param {object} data the session data
 * @param {{ id: string, name: string, type: string, address: string, approvalNumber: string, details: object }} transporter the added transporter
 */
function addTransporterEntry(data, transporter) {
  addEntry(data, {
    ...transporterRecordOf(transporter),
    details: transporter.details
  })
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
  TYPES_ADDED_BY_CHOICE_KEY,
  addTypeByChoice,
  addressBookEntries,
  addressLinesOf,
  addEntry,
  addTransporterEntry,
  changeEntry,
  deleteEntry,
  findViewableAddress,
  listedEntries,
  matchesSearch,
  recordOfManualAddress,
  sameAddressKeyOf,
  successMessageOf
}
