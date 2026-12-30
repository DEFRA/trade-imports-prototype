const realData = require('./real-data')

const typesOf = (address) =>
  address.types?.length ? address.types : [address.type].filter(Boolean)

const isOfSection = (address, section) =>
  typesOf(address).some((type) => section.types.includes(type))

const linesOfAddressBookEntry = ({ addressLines, details = {} }) => {
  if (addressLines?.length) {
    return addressLines
  }
  const townPostcode = [details.townOrCity, details.county, details.postcode]
    .filter(Boolean)
    .join(', ')
  return [details.addressLine1, details.addressLine2, townPostcode].filter(
    Boolean
  )
}

const asConsignmentAddress = (entry) => ({
  id: entry.id,
  types: typesOf(entry),
  name: entry.name || entry.details?.nameOrOrganisation || '',
  addressLines: linesOfAddressBookEntry(entry),
  country: entry.country || entry.details?.country || ''
})

function firstOfEachId(addresses) {
  const byId = new Map()
  for (const address of addresses) {
    if (address.id && !byId.has(address.id)) {
      byId.set(address.id, address)
    }
  }
  return [...byId.values()]
}

const searchTextOf = ({ name, addressLines, country }) =>
  [name, ...addressLines, country].join(' ').toLowerCase()

function addressesOfSection(data, section) {
  const addedForNotification = (data.consignmentAddedAddresses ?? [])
    .filter((address) => isOfSection(address, section))
    .map(asConsignmentAddress)
  const addedToAddressBook = (data.addressBookAddedAddresses ?? [])
    .filter((entry) => isOfSection(entry, section))
    .map(asConsignmentAddress)
  const parties = realData
    .parties()
    .filter((party) => isOfSection(party, section))
    .map(asConsignmentAddress)
  return firstOfEachId([
    ...addedForNotification,
    ...addedToAddressBook,
    ...parties
  ]).map((address) => ({ ...address, searchText: searchTextOf(address) }))
}

module.exports = {
  addressesOfSection,
  asConsignmentAddress,
  searchTextOf,
  typesOf
}
