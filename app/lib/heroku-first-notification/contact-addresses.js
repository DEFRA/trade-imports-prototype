const { readHerokuOnlyData } = require('../converted-heroku/heroku-only-data')
const { trimmed } = require('../converted-heroku/posted-values')

const CONTACT_ADDRESS_TYPES = ['branch-address', 'contact']

const typesOf = (entry) =>
  Array.isArray(entry.types) && entry.types.length
    ? entry.types
    : [entry.type].filter(Boolean)

const contactAddressOf = ({ id, name, addressLines, country }) => ({
  id,
  name,
  addressLines: addressLines ?? [],
  country
})

const withoutRepeatedIds = (addresses) => {
  const seenIds = new Set()
  return addresses.filter(({ id }) => {
    if (!id || seenIds.has(id)) {
      return false
    }
    seenIds.add(id)
    return true
  })
}

/**
 * The contact addresses to choose from: those added in this notification,
 * the address book additions that are a branch address or a contact, then
 * the committed contact addresses, each id once.
 */
const listedContactAddresses = (data) =>
  withoutRepeatedIds([
    ...(data.contactAddedAddresses ?? []).map(contactAddressOf),
    ...(data.addressBookAddedAddresses ?? [])
      .filter((entry) =>
        typesOf(entry).some((type) => CONTACT_ADDRESS_TYPES.includes(type))
      )
      .map(contactAddressOf),
    ...readHerokuOnlyData('contact-addresses').map(contactAddressOf)
  ])

/**
 * The radio items for the listed contact addresses, each showing the address
 * lines as its hint.
 */
const contactAddressItems = (data, selectedId) =>
  listedContactAddresses(data).map(({ id, name, addressLines }) => ({
    value: id,
    text: name,
    hint: { text: addressLines.join(', ') },
    checked: selectedId === id
  }))

/**
 * Stores the listed contact address with the id, as its lines and its id, and
 * returns whether there is one.
 */
function chooseContactAddress(data, addressId) {
  const address = listedContactAddresses(data).find(
    ({ id }) => id === addressId
  )
  if (!address) {
    return false
  }
  data.contactAddress = [
    address.name,
    ...address.addressLines,
    address.country
  ].join('\n')
  data.contactAddressId = address.id
  return true
}

/**
 * Whether the notification holds a contact address that is still listed.
 */
const hasContactAddress = (data) =>
  trimmed(data.contactAddress) !== '' &&
  listedContactAddresses(data).some(({ id }) => id === data.contactAddressId)

module.exports = {
  listedContactAddresses,
  contactAddressItems,
  chooseContactAddress,
  hasContactAddress
}
