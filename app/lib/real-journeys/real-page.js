const cheerio = require('cheerio')

const SUBMIT_SELECTOR = 'button, input[type="submit"]'
const DATE_PART = /^(.*)-(day|month|year)$/

const collapse = (text) => text.replace(/\s+/g, ' ').trim()

const escapeHtml = (text) =>
  text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')

const formOf = ($) => {
  const forms = $('main form').toArray()
  const withToken = forms.find(
    (form) => $(form).find('input[name="concurrencyToken"]').length > 0
  )
  return $(withToken ?? forms[0])
}

const labelFor = ($, element) => {
  const id = element.attr('id')
  const own = id ? collapse($(`label[for="${id}"]`).first().text()) : ''
  if (own) {
    return own
  }
  const group = element.closest('.govuk-form-group')
  return collapse(group.find('legend, label.govuk-label').first().text())
}

const hintFor = ($, element) => {
  const id = element.attr('id')
  const own = id ? $(`#${id}-item-hint, #${id}-hint`).first() : $()
  if (own.length) {
    return collapse(own.text())
  }
  const group = element.closest('.govuk-form-group')
  return collapse(group.find('.govuk-hint').first().text())
}

const optionOf = ($, input) => ({
  value: input.attr('value') ?? '',
  label: labelFor($, input),
  hint: hintFor($, input),
  checked: input.attr('checked') !== undefined
})

const groupField = (fields, name, make) => {
  if (!fields.has(name)) {
    fields.set(name, make())
  }
  return fields.get(name)
}

const addChoice = ($, fields, input, kind) => {
  const name = input.attr('name')
  const field = groupField(fields, name, () => ({
    name,
    kind,
    label: collapse(input.closest('fieldset').find('legend').first().text()),
    hint: collapse(
      input.closest('.govuk-form-group').find('.govuk-hint').first().text()
    ),
    options: [],
    controls: [name]
  }))
  field.options.push(optionOf($, input))
}

const addSelect = ($, fields, select) => {
  const name = select.attr('name')
  fields.set(name, {
    name,
    kind: 'select',
    label: labelFor($, select),
    hint: hintFor($, select),
    options: select
      .find('option')
      .toArray()
      .map((option) => ({
        value: $(option).attr('value') ?? collapse($(option).text()),
        label: collapse($(option).text()),
        checked: $(option).attr('selected') !== undefined
      })),
    controls: [name]
  })
}

const addDateInput = (fields, input) => {
  const name = input.attr('name')
  const [, prefix] = DATE_PART.exec(name) ?? []
  const field = groupField(fields, prefix, () => ({
    name: prefix,
    kind: 'date-parts',
    label: collapse(input.closest('fieldset').find('legend').first().text()),
    hint: collapse(
      input.closest('.govuk-form-group').find('.govuk-hint').first().text()
    ),
    values: {},
    controls: []
  }))
  field.controls.push(name)
  field.values[name] = input.attr('value') ?? ''
}

const addTextInput = ($, fields, input) => {
  const name = input.attr('name')
  fields.set(name, {
    name,
    kind: input.closest('.moj-datepicker').length ? 'date-picker' : 'text',
    inputType: input.attr('type') ?? 'text',
    label: labelFor($, input),
    hint: hintFor($, input),
    value: input.attr('value') ?? '',
    controls: [name]
  })
}

const addTextarea = ($, fields, textarea) => {
  const name = textarea.attr('name')
  fields.set(name, {
    name,
    kind: 'textarea',
    label: labelFor($, textarea),
    hint: hintFor($, textarea),
    value: textarea.text(),
    controls: [name]
  })
}

const submitControlOf = ($, element) => ({
  name: element.attr('name') ?? null,
  value: element.attr('value') ?? null,
  text: collapse(element.text())
})

const addInput = ($, fields, hiddenFields, input) => {
  const type = (input.attr('type') ?? 'text').toLowerCase()
  const name = input.attr('name')
  if (!name || type === 'submit') {
    return
  }
  if (type === 'hidden') {
    hiddenFields.push({ name, value: input.attr('value') ?? '' })
  } else if (type === 'radio') {
    addChoice($, fields, input, 'radios')
  } else if (type === 'checkbox') {
    addChoice($, fields, input, 'checkboxes')
  } else if (
    input.closest('.govuk-date-input').length &&
    DATE_PART.test(name)
  ) {
    addDateInput(fields, input)
  } else {
    addTextInput($, fields, input)
  }
}

const readControls = ($, form) => {
  const fields = new Map()
  const hiddenFields = []
  form.find('input, select, textarea').each((_, node) => {
    const element = $(node)
    if (node.tagName === 'select') {
      addSelect($, fields, element)
    } else if (node.tagName === 'textarea') {
      addTextarea($, fields, element)
    } else {
      addInput($, fields, hiddenFields, element)
    }
  })
  return { fields: [...fields.values()], hiddenFields }
}

const readTitle = ($) => collapse($('title').first().text())

const headingOf = ($) => collapse($('main h1').first().text())

const submitControlsOf = ($, form) =>
  form
    .find(SUBMIT_SELECTOR)
    .toArray()
    .filter(
      (node) =>
        node.tagName !== 'button' ||
        ($(node).attr('type') ?? 'submit') === 'submit'
    )
    .map((node) => submitControlOf($, $(node)))

const idToFieldName = ($, id) => {
  const element = $(`[id="${id}"]`).first()
  return element.attr('name') ?? id
}

/**
 * The form a real journey page renders: its controls with labels, hints and
 * options, its hidden fields, its submit controls, its concurrency token,
 * its H1 and its browser title.
 */
const readForm = (html) => {
  const $ = cheerio.load(html)
  const form = formOf($)
  const { fields, hiddenFields } = readControls($, form)
  return {
    title: readTitle($),
    heading: headingOf($),
    concurrencyToken:
      hiddenFields.find(({ name }) => name === 'concurrencyToken')?.value ??
      null,
    hiddenFields,
    fields,
    submitControls: submitControlsOf($, form)
  }
}

/**
 * The messages of a real page's error summary, each with the name of the
 * field it points at.
 */
const readErrorSummary = (html) => {
  const $ = cheerio.load(html)
  return $('.govuk-error-summary__list a')
    .toArray()
    .map((node) => {
      const href = $(node).attr('href') ?? ''
      return {
        message: collapse($(node).text()),
        field: idToFieldName($, href.replace(/^#/, ''))
      }
    })
}

const MAIN_OPEN = /<main\b[^>]*>/
const MAIN_CLOSE = '</main>'
const TITLE = /<title>([\s\S]*?)<\/title>/

const titleWithRealPattern = (realTitle, title) => {
  const rest = realTitle
    .replace(/^Error: /, '')
    .split(' - ')
    .slice(1)
  return [title, ...rest].join(' - ')
}

/**
 * The real page with its main content replaced by `bodyHtml` and its
 * browser title's first part replaced by `title`. Everything outside the
 * main content is left exactly as the real app sent it.
 */
const putBodyInMain = (html, { bodyHtml, title }) => {
  const open = MAIN_OPEN.exec(html)
  const closeAt = html.lastIndexOf(MAIN_CLOSE)
  if (!open || closeAt < open.index) {
    throw new Error('The real page has no main content to replace')
  }
  const withBody = `${html.slice(0, open.index + open[0].length)}${bodyHtml}${html.slice(closeAt)}`
  return withBody.replace(TITLE, (_, realTitle) => {
    return `<title>${escapeHtml(titleWithRealPattern(collapse(realTitle), title))}</title>`
  })
}

module.exports = { readForm, readErrorSummary, putBodyInMain }
