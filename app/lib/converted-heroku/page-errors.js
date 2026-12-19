const errorListOf = (errors = {}) =>
  Object.values(errors).map(({ text, href }) => ({ text, href }))

const refusal = ({ errors, values }) => ({
  ok: false,
  error: Object.values(errors)[0]?.text,
  errors,
  values
})

module.exports = { errorListOf, refusal }
