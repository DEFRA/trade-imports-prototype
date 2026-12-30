const FULL_POSTCODE = /^(?:[A-Z]{1,2}[0-9][A-Z0-9]?[0-9][A-Z]{2}|GIR0AA)$/
const OUTWARD_CODE = /^(?:[A-Z]{1,2}[0-9][A-Z0-9]?|GIR)$/
const INWARD_CODE_LENGTH = 3

const normalisePostcode = (value) =>
  String(value ?? '')
    .replace(/\s+/g, '')
    .toUpperCase()

const isFullPostcode = (normalised) => FULL_POSTCODE.test(normalised)

const isNorthernIrelandPostcode = (postcode) =>
  normalisePostcode(postcode).startsWith('BT')

const outwardCodeOf = (normalised) => normalised.slice(0, -INWARD_CODE_LENGTH)

const isOutwardCode = (value) => OUTWARD_CODE.test(value)

const formatPostcode = (normalised) =>
  `${outwardCodeOf(normalised)} ${normalised.slice(-INWARD_CODE_LENGTH)}`

module.exports = {
  normalisePostcode,
  isFullPostcode,
  isNorthernIrelandPostcode,
  outwardCodeOf,
  isOutwardCode,
  formatPostcode
}
