const fs = require('fs')
const path = require('path')
const yaml = require('js-yaml')
const { BASE_OVERLAYS_DIR } = require('./overlays-copy')
const {
  writeFileIn,
  journeyYamlOf
} = require('../../test-support/overlay-folder')

const overlayFolder = (setId) => path.join(BASE_OVERLAYS_DIR, setId)

const writeInOverlay = (setId, name, content) =>
  writeFileIn(overlayFolder(setId), name, content)

const existingEntries = (setId) => {
  const file = path.join(overlayFolder(setId), 'journey.yaml')
  return fs.existsSync(file)
    ? (yaml.load(fs.readFileSync(file, 'utf8')).pages ?? [])
    : []
}

const journeyEntryOf = ({ id, ...rest }) => ({
  id,
  yaml: Object.keys(rest).length ? yaml.dump(rest).trimEnd() : ''
})

const addJourneyEntry = (setId, entry) => {
  const entries = [
    ...existingEntries(setId).filter(({ id }) => id !== entry.id),
    entry
  ].map(journeyEntryOf)
  writeInOverlay(setId, 'journey.yaml', journeyYamlOf(setId, entries))
}

const optionsYaml = (options) =>
  options.map(({ label, value }) => ({ label, value }))

const markdownOf = (frontmatter, heading) =>
  `---\n${yaml.dump(frontmatter)}---\n\n# ${heading}\n`

const pageKindOf = (form) => {
  const TEXT_KINDS = ['text', 'textarea']
  const [only] = form.fields
  if (form.fields.length === 1 && only.kind === 'radios') {
    return 'radios'
  }
  if (form.fields.length === 1 && only.kind === 'select') {
    return 'select'
  }
  if (form.fields.every(({ kind }) => TEXT_KINDS.includes(kind))) {
    return form.fields.length === 1
      ? only.kind === 'textarea'
        ? 'textarea'
        : 'input'
      : 'form'
  }
  return 'custom'
}

const controlMacro = (field) => {
  if (field.kind === 'radios' || field.kind === 'checkboxes') {
    const macro = field.kind === 'radios' ? 'govukRadios' : 'govukCheckboxes'
    return `{{ ${macro}({ name: "${field.name}", idPrefix: "${field.name}", fieldset: { legend: { text: "${field.label}" } }, items: ${JSON.stringify(
      field.options.map(({ value, label }) => ({ value, text: label }))
    )} }) }}`
  }
  if (field.kind === 'select') {
    return `{{ govukSelect({ id: "${field.name}", name: "${field.name}", label: { text: "${field.label}" }, items: ${JSON.stringify(
      field.options.map(({ value, label }) => ({ value, text: label }))
    )} }) }}`
  }
  if (field.kind === 'date-picker') {
    return `{{ mojDatePicker({ id: "${field.name}", name: "${field.name}", label: { text: "${field.label}" } }) }}`
  }
  if (field.kind === 'date-parts') {
    return `{{ govukDateInput({ id: "${field.name}", namePrefix: "${field.name}", fieldset: { legend: { text: "${field.label}" } } }) }}`
  }
  if (field.kind === 'textarea') {
    return `{{ govukTextarea({ id: "${field.name}", name: "${field.name}", label: { text: "${field.label}" } }) }}`
  }
  return `{{ govukInput({ id: "${field.name}", name: "${field.name}", label: { text: "${field.label}" } }) }}`
}

const customTemplateOf = (form) => `{% extends "journey-engine/_page.html" %}
{% block pageBody %}
<form action="{{ page.path }}" method="post" novalidate>
  {% include "journey-engine/_error-summary.html" %}
  <h1 class="govuk-heading-l">{{ content.heading }}</h1>
  ${form.fields.map(controlMacro).join('\n  ')}
  {{ govukButton({ text: "Continue" }) }}
</form>
{% endblock %}
`

const frontmatterOf = (kind, form) => {
  const [only] = form.fields
  const base = {
    type: kind,
    errors: { required: 'Your own message' },
    button: 'Continue'
  }
  if (kind === 'radios' || kind === 'select') {
    return { ...base, field: only.name, options: optionsYaml(only.options) }
  }
  if (kind === 'input' || kind === 'textarea') {
    return { ...base, field: only.name }
  }
  if (kind === 'form') {
    return {
      ...base,
      fields: form.fields.map(({ name, label }) => ({ name, label }))
    }
  }
  return { type: 'custom', text: {}, button: 'Continue' }
}

const entryOf = (kind, form, id, setId) => {
  const [only] = form.fields
  if (kind === 'custom') {
    return { id, template: `${setId}/views/${id}`, links: [] }
  }
  if (kind === 'form') {
    return { id, sessionKey: `${id}Answers` }
  }
  return { id, field: only.name }
}

/**
 * Writes a taken page the way `tim prototype take` does, from the real
 * form the prototype's form route read: the page file, base record,
 * journey entry and, for a page with a date or mixed controls, a template.
 */
const takePage = ({
  setId,
  form,
  page,
  heading,
  fields,
  placeholders,
  template
}) => {
  const kind = template ? 'custom' : pageKindOf(form)
  writeInOverlay(
    setId,
    `pages/${page.id}.md`,
    markdownOf(frontmatterOf(kind, form), heading)
  )
  if (kind === 'custom') {
    writeInOverlay(
      setId,
      `views/${page.id}.html`,
      template ?? customTemplateOf(form)
    )
  }
  writeInOverlay(
    setId,
    `taken/${page.id}.json`,
    JSON.stringify({
      page,
      fields:
        fields ??
        form.fields.map(({ name, controls }) => ({
          name,
          mandatory: true,
          gateRead: false,
          controls
        }))
    })
  )
  addJourneyEntry(setId, {
    ...entryOf(kind, form, page.id, setId),
    ...(placeholders ? { placeholders } : {})
  })
  return kind
}

const addNewPage = ({ setId, id, after, heading, field, options }) => {
  writeInOverlay(
    setId,
    `pages/${id}.md`,
    markdownOf(
      {
        type: 'radios',
        field,
        options: options.map((option) => ({ label: option, value: option })),
        errors: { required: 'Your own message' },
        button: 'Continue'
      },
      heading
    )
  )
  addJourneyEntry(setId, { id, field, after })
}

const writeManifestWith = (setId, change) => {
  const file = path.join(overlayFolder(setId), 'overlay.json')
  const manifest = JSON.parse(fs.readFileSync(file, 'utf8'))
  change(manifest)
  fs.writeFileSync(file, `${JSON.stringify(manifest, null, 2)}\n`)
}

const turnResearchModeOn = (setId) =>
  writeManifestWith(setId, (manifest) => {
    manifest.researchMode = true
  })

const turnResearchModeOff = (setId) =>
  writeManifestWith(setId, (manifest) => {
    delete manifest.researchMode
  })

const removeOwnPages = (setId) => {
  for (const name of [
    'journey.yaml',
    'pages',
    'taken',
    'views',
    'ledger.json',
    'requirements.json'
  ]) {
    fs.rmSync(path.join(overlayFolder(setId), name), {
      recursive: true,
      force: true
    })
  }
}

const writeRequirements = (setId, pages) =>
  writeInOverlay(setId, 'requirements.json', JSON.stringify({ pages }))

module.exports = {
  takePage,
  addNewPage,
  removeOwnPages,
  writeRequirements,
  turnResearchModeOn,
  turnResearchModeOff
}
