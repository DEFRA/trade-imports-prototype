const NOT_ANSWERS = ['crumb', 'concurrencyToken']
const REAL_SUBMIT_CONTROL_NAMES = ['action', 'exit']

/**
 * Copies the answers of a POST the real service accepted into the
 * participant's notification entry, by field name. A name the form posts that
 * is not an answer (the crumb, the concurrency token, a submit control) is
 * left out, and a name posted again keeps its latest value. With `names`,
 * only those names are copied. `submitControlNames` are the names of the
 * page form's submit controls, and default to `REAL_SUBMIT_CONTROL_NAMES`.
 */
const mirrorAcceptedAnswers = ({
  entry,
  body = {},
  names,
  submitControlNames = REAL_SUBMIT_CONTROL_NAMES
}) => {
  const notMirrored = [...NOT_ANSWERS, ...submitControlNames]
  const answers = Object.entries(body).filter(
    ([name]) => !notMirrored.includes(name) && (!names || names.includes(name))
  )
  entry.mirror = { ...entry.mirror, ...Object.fromEntries(answers) }
}

module.exports = { mirrorAcceptedAnswers, NOT_ANSWERS }
