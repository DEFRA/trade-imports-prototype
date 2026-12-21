const trimmed = (value) => String(value ?? '').trim()

const queryValueOf = (query, name) => trimmed(query[name])

const isWholeNumberOfAtLeastOne = (answer) =>
  /^\d+$/.test(String(answer ?? '')) && Number(answer) >= 1

const listOf = (value, field) => {
  if (value == null || trimmed(value) === '') {
    return []
  }
  if (Array.isArray(value)) {
    return value.filter(Boolean)
  }
  try {
    const parsed = JSON.parse(trimmed(value))
    return Array.isArray(parsed) ? parsed.filter(Boolean) : []
  } catch (err) {
    console.warn('Malformed list ignored', { field, err })
    return []
  }
}

const checkedValuesOf = (value) =>
  [].concat(value ?? []).filter((checked) => {
    const posted = trimmed(checked)
    return posted !== '' && posted !== '_unchecked'
  })

function listedAnswer(ctx, { field, options }) {
  const answer = trimmed(ctx.body[field])
  if (options.some(({ value }) => value === answer)) {
    return answer
  }
  if (answer) {
    console.warn('Unlisted answer ignored', {
      journeyId: ctx.journey.id,
      pageId: ctx.page.id,
      field
    })
  }
  return null
}

function listedAnswers(ctx, { field, listed }) {
  const answers = checkedValuesOf(ctx.body[field])
  const listedAnswersOnly = answers.filter((answer) => listed.includes(answer))
  if (listedAnswersOnly.length < answers.length) {
    console.warn('Unlisted answer ignored', {
      journeyId: ctx.journey.id,
      pageId: ctx.page.id,
      field
    })
  }
  return listedAnswersOnly
}

module.exports = {
  trimmed,
  queryValueOf,
  checkedValuesOf,
  listOf,
  listedAnswer,
  listedAnswers,
  isWholeNumberOfAtLeastOne
}
