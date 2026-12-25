// From DEFRA/content-driven-prototype and DEFRA/nrf-prototypes (MIT/OGL, see LICENSES/)

const pageTypes = require('./page-types')

function validateEmail(email) {
  if (!email || email.trim() === '') {
    return { valid: false, error: 'Enter your email address' }
  }
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return {
      valid: false,
      error:
        'Enter an email address in the correct format, like name@example.com'
    }
  }
  return { valid: true }
}

function message(page, key, fallback) {
  const errors = (page.content && page.content.errors) || {}
  return errors[key] || errors.required || fallback || 'There is a problem'
}

function fail(page, key, fallback) {
  return { ok: false, error: message(page, key, fallback) }
}

function validateRadios(page, body) {
  const value = body[page.field]
  if (!value) {
    return fail(page, 'required')
  }
  return { ok: true, value }
}

function validateCheckboxes(page, body) {
  let value = body[page.field]
  if (value === undefined) {
    value = []
  }
  value = [].concat(value).filter((v) => v && v !== '_unchecked')
  if (value.length === 0) {
    return fail(page, 'required')
  }
  return { ok: true, value }
}

function validateInput(page, body) {
  const value = String(body[page.field] || '').trim()
  if (!value) {
    return fail(page, 'required')
  }
  return { ok: true, value }
}

function validateTextarea(page, body) {
  const value = String(body[page.field] || '').trim()
  if (!value && !page.content.optional) {
    return fail(page, 'required')
  }
  if (page.content.maxLength && value.length > page.content.maxLength) {
    return fail(page, 'tooLong')
  }
  return { ok: true, value }
}

function validateNumber(page, body) {
  const raw = String(body[page.field] || '').trim()
  if (!raw) {
    return fail(page, 'required')
  }
  const value = Number(raw)
  if (Number.isNaN(value)) {
    return fail(page, 'invalid')
  }
  if (!Number.isInteger(value)) {
    return fail(page, 'whole')
  }
  if (page.min !== undefined && value < page.min) {
    return fail(page, 'min')
  }
  if (page.max !== undefined && value > page.max) {
    return fail(page, 'max')
  }
  return { ok: true, value }
}

function validateEmailField(page, body) {
  const value = String(body[page.field] || '').trim()
  const result = validateEmail(value)
  if (!result.valid) {
    const key = value ? 'format' : 'required'
    return fail(page, key, result.error)
  }
  return { ok: true, value }
}

function fieldMessage(field, key) {
  return (
    field.errors[key] ||
    field.errors.required ||
    `Enter ${String(field.label).toLowerCase()}`
  )
}

const UK_POSTCODE = /^[a-z]{1,2}\d[a-z\d]?\d[a-z]{2}$/i

function isCheckedPostcode(field) {
  return field.autocomplete === 'postal-code' && field.errors.format
}

function formatPostcode(raw) {
  const compact = raw.replace(/\s+/g, '').toUpperCase()
  return `${compact.slice(0, -3)} ${compact.slice(-3)}`
}

function validateForm(page, body) {
  const errors = []
  const value = {}
  for (const field of page.content.fields || []) {
    const raw = String(body[field.name] || '').trim()
    if (!raw && !field.optional) {
      errors.push({
        field: field.name,
        message: fieldMessage(field, 'required')
      })
    } else if (raw && isCheckedPostcode(field)) {
      if (UK_POSTCODE.test(raw.replace(/\s+/g, ''))) {
        value[field.key] = formatPostcode(raw)
      } else {
        errors.push({
          field: field.name,
          message: field.errors.format
        })
      }
    } else if (
      raw &&
      field.type === 'email' &&
      field.errors.format &&
      !validateEmail(raw).valid
    ) {
      errors.push({
        field: field.name,
        message: field.errors.format
      })
    } else if (raw) {
      value[field.key] = raw
    }
  }
  if (errors.length) {
    return { ok: false, errors, error: errors[0].message, values: body }
  }
  return { ok: true, value }
}

/**
 * Error list shown when a form page is previewed with ?error=1 (every
 * required field's `required` message) or ?error=<key> (the fields whose
 * errors name that key, falling back to the required list when none do).
 */
function previewErrors(page, key = 'required') {
  const fields = page.content.fields || []
  if (key !== 'required') {
    const named = fields.filter((field) => field.errors && field.errors[key])
    if (named.length) {
      return named.map((field) => ({
        field: field.name,
        message: fieldMessage(field, key)
      }))
    }
  }
  return fields
    .filter((field) => !field.optional)
    .map((field) => ({
      field: field.name,
      message: fieldMessage(field, 'required')
    }))
}

function validateFileUpload(page, body, file, multerError) {
  if (multerError) {
    if (multerError.code === 'LIMIT_FILE_SIZE') {
      return fail(page, 'tooLarge')
    }
    return fail(page, 'uploadFailed')
  }
  if (!file) {
    return fail(page, 'required')
  }
  const name = String(file.originalname || '').toLowerCase()
  const ext = name.includes('.') ? name.slice(name.lastIndexOf('.')) : ''
  const accept = page.accept || []
  if (accept.length && !accept.includes(ext)) {
    return fail(page, 'wrongType')
  }
  if (file.size === 0) {
    return fail(page, 'empty')
  }
  return { ok: true, value: file }
}

function withRevealedFields(page, body, chosen) {
  if (!chosen.ok) {
    return chosen
  }
  const revealed = pageTypes.validateRevealed(page, body, chosen.value, {
    validateForm
  })
  return revealed.ok ? { ...chosen, revealed: revealed.revealed } : revealed
}

/**
 * Validate the submitted body/file for a page. `answers` are the session's
 * answers so far.
 *
 * On success returns `{ ok: true, value }`. On refusal returns the page's
 * `error` message, or for a `form` page and for revealed fields `errors`
 * (one per field, each naming its field) and the submitted `values`.
 */
function validatePage(page, body = {}, file, multerError, answers = {}) {
  switch (page.type) {
    case 'radios':
      return withRevealedFields(page, body, validateRadios(page, body))
    case 'select':
      return validateRadios(page, body)
    case 'checkboxes':
      return withRevealedFields(page, body, validateCheckboxes(page, body))
    case 'check-answers':
      return validateCheckboxes(page, body)
    case 'date':
    case 'add-another':
      return pageTypes.validate(page, body, { message, answers })
    case 'input':
    case 'password':
      return validateInput(page, body)
    case 'textarea':
      return validateTextarea(page, body)
    case 'form':
      return validateForm(page, body)
    case 'number':
      return validateNumber(page, body)
    case 'email':
      return validateEmailField(page, body)
    case 'file-upload':
      return validateFileUpload(page, body, file, multerError)
    default:
      return { ok: true, value: undefined }
  }
}

module.exports = { validatePage, previewErrors, message }
