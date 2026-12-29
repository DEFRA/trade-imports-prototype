const yaml = require('js-yaml')

function holdsOnlyCommentsOrBlanks(text) {
  return text.split(/\r?\n/).every((line) => /^\s*(#.*)?$/.test(line))
}

/**
 * Parse a YAML document. Text that is empty, or holds only comments and
 * blank lines, gives `undefined`; invalid YAML throws a YAMLException.
 *
 * @param {string} text
 * @returns {unknown}
 */
function loadYaml(text) {
  if (holdsOnlyCommentsOrBlanks(text)) {
    return undefined
  }
  return yaml.load(text)
}

module.exports = { loadYaml }
