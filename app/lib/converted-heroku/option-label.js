/**
 * Gives the label an answer is shown under: its listed option's text, else the
 * answer itself.
 * @param {{value: string, text: string}[]} options
 * @param {string} value
 * @returns {string}
 */
const optionLabelOf = (options, value) =>
  options.find((option) => option.value === value)?.text ?? value

module.exports = { optionLabelOf }
