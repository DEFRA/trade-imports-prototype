const {
  listedEntries,
  matchesSearch,
  sameAddressKeyOf
} = require('./address-book-entries')
const { usesOfTypes } = require('./address-categories')
const { filled } = require('./filled-text')
const { addressWithQuery } = require('./page-links')
const { trimmed } = require('./posted-values')
const { transporterTypeOf } = require('./transporters')

const ADDRESSES_TAB = 'addresses'
const TRANSPORTERS_TAB = 'transporters'
const TAB_QUERY_NAME = 'tab'

const isTransporterEntry = (entry) => entry.types.includes('transporter')

function typeIdsOf(entry) {
  if (isTransporterEntry(entry)) {
    const transporterType = transporterTypeOf(entry.typeLabel) || 'commercial'
    return [`${transporterType}-transporter`]
  }
  return usesOfTypes(entry.types).filter((type) => type !== 'contact')
}

function approvalNumberTextOf(entry, typeIds, listWords) {
  if (!typeIds.includes('commercial-transporter')) {
    return listWords.approvalNotApplicable
  }
  return entry.approvalNumber || listWords.approvalNotProvided
}

function listRowOf(entry, words) {
  const typeIds = typeIdsOf(entry)
  return {
    ...entry,
    typeIds,
    isTransporter: isTransporterEntry(entry),
    approvalNumberText: approvalNumberTextOf(entry, typeIds, words.listDesign)
  }
}

const typeNameOf = (typeId, words) =>
  words.listDesign.typeOrder.find(({ id }) => id === typeId)?.text ??
  words.addressTypeLabels[typeId]

const rowKeyOf = (row) =>
  sameAddressKeyOf(row, row.isTransporter ? TRANSPORTERS_TAB : ADDRESSES_TAB)

function rowsMergedBySameAddress(rows) {
  const mergedByKey = new Map()
  for (const row of rows) {
    const key = rowKeyOf(row)
    const earlier = mergedByKey.get(key)
    if (!earlier) {
      mergedByKey.set(key, { ...row, typeIds: [...row.typeIds] })
      continue
    }
    earlier.typeIds = [...new Set([...earlier.typeIds, ...row.typeIds])]
    earlier.searchText = `${earlier.searchText} ${row.searchText}`
  }
  return [...mergedByKey.values()]
}

function inTypeOrder(typeIds, typeOrder) {
  const orderedIds = typeOrder.map(({ id }) => id)
  const known = typeIds.filter((typeId) => orderedIds.includes(typeId))
  const unknown = typeIds.filter((typeId) => !orderedIds.includes(typeId))
  return [
    ...known.sort(
      (first, second) => orderedIds.indexOf(first) - orderedIds.indexOf(second)
    ),
    ...unknown.sort()
  ]
}

function listRowsOf(entries, words) {
  const { typeOrder } = words.listDesign
  return rowsMergedBySameAddress(
    entries
      .map((entry) => listRowOf(entry, words))
      .filter(({ typeIds }) => typeIds.length)
  ).map((row) => {
    const typeIds = inTypeOrder(row.typeIds, typeOrder)
    return {
      ...row,
      typeIds,
      typeNames: typeIds.map((typeId) => typeNameOf(typeId, words))
    }
  })
}

const typeIdsInUse = (rows, typeOrder) =>
  inTypeOrder([...new Set(rows.flatMap(({ typeIds }) => typeIds))], typeOrder)

const tabOf = (query, hasTransportersTab) =>
  hasTransportersTab && trimmed(query[TAB_QUERY_NAME]) === TRANSPORTERS_TAB
    ? TRANSPORTERS_TAB
    : ADDRESSES_TAB

const isInTab = (row, tab) => row.isTransporter === (tab === TRANSPORTERS_TAB)

const tabQueryOf = (tab) =>
  tab === TRANSPORTERS_TAB ? { [TAB_QUERY_NAME]: TRANSPORTERS_TAB } : {}

function tabsOf(rows, { basePath, search, currentTab, tabWords }) {
  const matchCountOf = (tab) =>
    rows.filter((row) => isInTab(row, tab) && matchesSearch(row, search)).length
  return [ADDRESSES_TAB, TRANSPORTERS_TAB].map((tab) => ({
    id: tab,
    label: search
      ? filled(tabWords[tab].labelWithCount, { count: matchCountOf(tab) })
      : tabWords[tab].label,
    href: addressWithQuery(basePath, { ...tabQueryOf(tab), search }),
    selected: tab === currentTab
  }))
}

function searchSummaryOf(rows, search, summaryWords) {
  if (!search) {
    return undefined
  }
  const count = rows.filter((row) => matchesSearch(row, search)).length
  return {
    resultsText: filled(count === 1 ? summaryWords.one : summaryWords.other, {
      count
    }),
    forSearchText: filled(summaryWords.forSearchText, { search })
  }
}

/**
 * The address book as one list, `combined`, or as one list with transporters
 * in a tab of their own, `transporters-tab`: each name, address and country
 * once, with its type names in the page's order, the search, the filter by
 * the type names in use in the tab shown, 10 rows a page, and the tabs with
 * their match counts while a search is active.
 *
 * @param {object[]} entries the address book entries
 * @param {object} options
 * @param {'combined'|'transporters-tab'} options.design the list design
 * @param {object} options.query the page's query: search, type, tab and page
 * @param {string} options.basePath the page's address
 * @param {object} options.words the page's words
 * @returns {object} the page's list design model
 */
function addressBookListOf(entries, { design, query, basePath, words }) {
  const listWords = words.listDesign
  const hasTransportersTab = design === 'transporters-tab'
  const currentTab = tabOf(query, hasTransportersTab)
  const search = trimmed(query.search)
  const rows = listRowsOf(entries, words)
  const rowsInTab = hasTransportersTab
    ? rows.filter((row) => isInTab(row, currentTab))
    : rows
  const typeNamesInUse = typeIdsInUse(rowsInTab, listWords.typeOrder).map(
    (typeId) => typeNameOf(typeId, words)
  )
  const requestedType = trimmed(query.type)
  const typeFilter = typeNamesInUse.includes(requestedType) ? requestedType : ''
  const tabWords = listWords.tabs[currentTab]
  const listed = listedEntries(
    rowsInTab.filter(
      (row) => !typeFilter || row.typeNames.includes(typeFilter)
    ),
    { search, page: query.page },
    {
      basePath,
      words: tabWords,
      extraQuery: { ...tabQueryOf(currentTab), type: typeFilter },
      pageSize: 10
    }
  )
  return {
    hasTransportersTab,
    tabs: hasTransportersTab
      ? tabsOf(rows, {
          basePath,
          search,
          currentTab,
          tabWords: listWords.tabs
        })
      : [],
    currentTab,
    tabQuery: tabQueryOf(currentTab),
    tabWords,
    showsApprovalNumber: !hasTransportersTab || currentTab === TRANSPORTERS_TAB,
    searchSummary: hasTransportersTab
      ? searchSummaryOf(rows, search, listWords.searchSummary)
      : undefined,
    hasFilters: Boolean(search || typeFilter),
    clearHref: addressWithQuery(basePath, tabQueryOf(currentTab)),
    typeItems: [
      { value: '', text: words.allTypes, selected: !typeFilter },
      ...typeNamesInUse.map((typeName) => ({
        value: typeName,
        text: typeName,
        selected: typeName === typeFilter
      }))
    ],
    ...listed
  }
}

module.exports = { addressBookListOf }
