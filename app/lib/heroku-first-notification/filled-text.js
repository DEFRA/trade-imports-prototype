/**
 * A text with each `{name}` placeholder replaced by the value of that name.
 */
const filled = (template, values) =>
  Object.entries(values).reduce(
    (text, [name, value]) => text.replace(`{${name}}`, value),
    template
  )

module.exports = { filled }
