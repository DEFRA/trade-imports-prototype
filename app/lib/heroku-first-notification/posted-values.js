const trimmed = (value) => String(value ?? '').trim()

const isWholeNumberOfAtLeastOne = (answer) =>
  /^\d+$/.test(String(answer ?? '')) && Number(answer) >= 1

const listOf = (value) => {
  if (Array.isArray(value)) {
    return value.filter(Boolean)
  }
  try {
    const parsed = JSON.parse(trimmed(value))
    return Array.isArray(parsed) ? parsed.filter(Boolean) : []
  } catch {
    return []
  }
}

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

module.exports = {
  trimmed,
  listOf,
  listedAnswer,
  isWholeNumberOfAtLeastOne
}
