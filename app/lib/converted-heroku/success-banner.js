const { trimmed } = require('./posted-values')

const sentenceCasedName = (name) => {
  const cleaned = trimmed(name)
  return cleaned
    ? `${cleaned.charAt(0).toUpperCase()}${cleaned.slice(1).toLowerCase()}`
    : ''
}

function takeBannerName(data, key) {
  const name = trimmed(data[key])
  data[key] = null
  return name
}

/**
 * The success banner change, `{ kind, name }`, stored in the session under
 * the key, which it clears.
 */
function takeBannerChange(data, key) {
  const change = data[key]
  data[key] = null
  return change
}

module.exports = {
  sentenceCasedName,
  takeBannerName,
  takeBannerChange
}
