const realData = require('../converted-heroku/real-data')
const { readHerokuOnlyData } = require('../converted-heroku/heroku-only-data')
const { HOME_COUNTRY } = require('./address-fields')

const isUkPostcode = (value) =>
  /^[A-Z]{1,2}\d[A-Z\d]?\s*\d[A-Z]{2}$/i.test((value ?? '').trim())

const lastCommaPart = (text) => text.split(',').pop().trim()

function townAndPostcodeOf(line) {
  const trimmedLine = (line ?? '').trim()
  if (!trimmedLine) {
    return undefined
  }
  if (isUkPostcode(trimmedLine)) {
    return { townOrCity: '', postcode: trimmedLine.toUpperCase() }
  }
  const lastComma = trimmedLine.lastIndexOf(',')
  if (lastComma === -1) {
    return undefined
  }
  const location = trimmedLine.slice(0, lastComma).trim()
  return {
    townOrCity: lastCommaPart(location),
    postcode: trimmedLine.slice(lastComma + 1).trim()
  }
}

const withoutTownOrPostcode = (addressLine1, otherLines) => ({
  addressLine1,
  addressLine2: otherLines.join(', '),
  townOrCity: '',
  county: '',
  postcode: ''
})

function parseAddressLines(addressLines) {
  const lines = (addressLines ?? []).map((line) => line.trim()).filter(Boolean)
  if (!lines.length) {
    return withoutTownOrPostcode('', [])
  }
  if (lines.length === 1) {
    const single = townAndPostcodeOf(lines[0])
    return single
      ? { ...withoutTownOrPostcode('', []), ...single }
      : withoutTownOrPostcode(lines[0], [])
  }
  const lastLine = lines.at(-1)
  if (isUkPostcode(lastLine)) {
    return {
      ...withoutTownOrPostcode(lines[0], lines.slice(1, -2)),
      townOrCity: lastCommaPart(lines.at(-2)),
      postcode: lastLine.toUpperCase()
    }
  }
  const last = townAndPostcodeOf(lastLine)
  return last
    ? {
        ...withoutTownOrPostcode(lines[0], lines.slice(1, -1)),
        ...last
      }
    : withoutTownOrPostcode(lines[0], lines.slice(1))
}

const placeholderEmailOf = (name, country) => {
  const slug = name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '')
    .slice(0, 32)
  return country === HOME_COUNTRY ? `info@${slug}.co.uk` : `info@${slug}.eu`
}

function placeholderPhoneOf(country, phoneIndex) {
  const { phonePrefixes } = readHerokuOnlyData('address-search-addresses')
  const prefix = phonePrefixes[country] ?? phonePrefixes[HOME_COUNTRY]
  return [
    prefix,
    100 + (phoneIndex % 900),
    200 + (phoneIndex % 800),
    3000 + (phoneIndex % 7000)
  ].join(' ')
}

/**
 * The manual address fields for an address record: its lines parsed into
 * address line 1 and 2, town or city and postcode, with a placeholder email
 * and phone where the record has none. `phoneIndex` varies the placeholder
 * phone number between records.
 */
function manualFieldsOf(
  { name, addressLines, country, county, email, telephone },
  { phoneIndex = 0 } = {}
) {
  const { addressLine1, addressLine2, townOrCity, postcode } =
    parseAddressLines(addressLines)
  const shownCountry = country || HOME_COUNTRY
  return {
    nameOrOrganisation: name ?? '',
    addressLine1,
    addressLine2,
    townOrCity,
    county: county ?? '',
    postcode,
    country: shownCountry,
    email: email || placeholderEmailOf(name ?? '', country),
    phone: telephone || placeholderPhoneOf(country, phoneIndex)
  }
}

function searchOptionOf(address) {
  const label = `${address.name}, ${address.addressLines.join(', ')}, ${address.country}`
  return {
    id: address.id,
    label,
    manual: manualFieldsOf(address, { phoneIndex: address.phoneIndex })
  }
}

/**
 * The addresses the add details page searches: the snapshot parties and the
 * contact addresses in the United Kingdom and the EU, then the addresses only
 * Heroku has, each once by id and all sorted by label.
 */
function searchOptions() {
  const { countries, addresses } = readHerokuOnlyData(
    'address-search-addresses'
  )
  const byId = new Map()
  for (const address of [
    ...realData.parties(),
    ...readHerokuOnlyData('contact-addresses'),
    ...addresses
  ]) {
    if (countries.includes(address.country)) {
      byId.set(address.id, searchOptionOf(address))
    }
  }
  return [...byId.values()].sort((left, right) =>
    left.label.localeCompare(right.label)
  )
}

module.exports = { manualFieldsOf, parseAddressLines, searchOptions }
