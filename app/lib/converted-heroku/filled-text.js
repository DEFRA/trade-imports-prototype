/**
 * A text with each `{name}` placeholder replaced by the value of that name.
 */
const filled = (template, values) =>
  Object.entries(values).reduce(
    (text, [name, value]) => text.replaceAll(`{${name}}`, () => value),
    template
  )

module.exports = { filled }
