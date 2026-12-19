function revealedFieldsOf(option, where, { buildFields, problems }) {
  if (option.reveal === undefined) {
    return []
  }
  const fields = buildFields(option.reveal, 'form', `${where}.reveal`, problems)
  fields.forEach((field, i) => {
    const raw = Array.isArray(option.reveal) ? option.reveal[i] : undefined
    if (!raw || !raw.sessionKey) {
      problems.push(
        `${where}.reveal[${i}]: revealed field '${field.name}' needs a 'sessionKey' to store its answer under`
      )
      return
    }
    field.key = String(raw.sessionKey)
  })
  return fields
}

function chosenOptions(page, chosenValue) {
  const chosen = [].concat(chosenValue).map(String)
  return page.content.options.filter((option) =>
    chosen.includes(String(option.value))
  )
}

function allRevealedKeys(page) {
  return page.content.options.flatMap((option) =>
    (option.revealedFields || []).map((field) => field.key)
  )
}

function hasRevealedFields(page) {
  return allRevealedKeys(page).length > 0
}

function validateChosen(page, body, chosenValue, { validateForm }) {
  const fields = chosenOptions(page, chosenValue).flatMap(
    (option) => option.revealedFields || []
  )
  const checked = validateForm({ content: { fields } }, body)
  if (!checked.ok) {
    return { ok: false, errors: checked.errors, values: body }
  }
  return {
    ok: true,
    revealed: { keys: allRevealedKeys(page), values: checked.value }
  }
}

function storeKeys(revealed, data) {
  for (const key of revealed.keys) {
    if (revealed.values[key] === undefined) {
      delete data[key]
    } else {
      data[key] = revealed.values[key]
    }
  }
}

function itemsContent(page, ctx, plain) {
  const posted = ctx.body || {}
  const postedChoice =
    posted[page.field] === undefined
      ? undefined
      : [].concat(posted[page.field]).map(String)
  return page.content.options.map((option) => ({
    checkedByPost: postedChoice && postedChoice.includes(String(option.value)),
    fields: (option.revealedFields || []).map((field) => ({
      ...field,
      label: plain(field.label),
      hint: field.hint ? plain(field.hint) : undefined,
      value:
        posted[field.name] !== undefined
          ? posted[field.name]
          : ctx.data[field.key]
    }))
  }))
}

function revealSignature(page) {
  return page.content.options
    .flatMap((option) =>
      (option.revealedFields || []).map(
        (field) => `${option.value}:${field.name}:${field.key}`
      )
    )
    .sort()
    .join(', ')
}

function copyOnlyProblem(page, variant, where) {
  return revealSignature(variant) === revealSignature(page)
    ? null
    : `${where}: a variant keeps each option's revealed fields and their session keys (${revealSignature(page) || 'none'})`
}

const APPLIES_TO = ['radios', 'checkboxes']

function validateRevealed(page, body, chosenValue, helpers) {
  return APPLIES_TO.includes(page.type) && hasRevealedFields(page)
    ? validateChosen(page, body, chosenValue, helpers)
    : undefined
}

function storeRevealed(result, data) {
  if (result.revealed) {
    storeKeys(result.revealed, data)
  }
}

function content(page, ctx, { plain }) {
  return { revealed: itemsContent(page, ctx, plain) }
}

module.exports = {
  APPLIES_TO,
  revealedFieldsOf,
  copyOnlyProblem,
  validateRevealed,
  storeRevealed,
  content
}
