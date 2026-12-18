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

module.exports = {
  sentenceCasedName,
  takeBannerName
}
