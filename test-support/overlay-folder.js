const fs = require('fs')
const path = require('path')
const { makeTempDir } = require('./content-folder')

const indented = (text) =>
  text
    .split('\n')
    .map((line) => `    ${line}`)
    .join('\n')

const journeyYamlOf = (set, entries) =>
  `id: ${set}
name: ${set}
start: ${entries[0].id}
pages:
${entries.map(({ id, yaml = '' }) => `  - id: ${id}${yaml ? `\n${indented(yaml)}` : ''}`).join('\n')}
`

const writeFileIn = (dir, name, content) => {
  fs.mkdirSync(path.dirname(path.join(dir, name)), { recursive: true })
  fs.writeFileSync(path.join(dir, name), content)
}

/**
 * An overlays folder holding one overlay's own pages, from entries of
 * { id, yaml, markdown, record, view }: `yaml` is the page's lines in
 * journey.yaml, `record` its base record, `view` a custom template written
 * to `<set>/views/<id>.html`. Returns the folder.
 */
const writeOverlayFolder = ({ set, entries }) => {
  const overlaysDir = makeTempDir('overlays')
  const overlayDir = path.join(overlaysDir, set)
  writeFileIn(overlayDir, 'overlay.json', '{}')
  writeFileIn(overlayDir, 'journey.yaml', journeyYamlOf(set, entries))
  for (const { id, markdown, record, view } of entries) {
    writeFileIn(overlayDir, `pages/${id}.md`, markdown)
    if (record) {
      writeFileIn(overlayDir, `taken/${id}.json`, JSON.stringify(record))
    }
    if (view) {
      writeFileIn(overlayDir, `views/${id}.html`, view)
    }
  }
  return overlaysDir
}

const radiosMarkdown = (heading, field, options) => `---
type: radios
field: ${field}
options:
${options.map((option) => `  - label: ${option}\n    value: ${option}`).join('\n')}
errors:
  required: Your own message
---

# ${heading}
`

/**
 * The entry of a new page placed after the page `after` names, which is a
 * real page or an earlier new page: a radios page asking `field`, which
 * defaults to its id.
 */
const newPageEntry = ({ id, after, field = id, heading = 'Added' }) => ({
  id,
  yaml: `field: ${field}\nafter: ${after}`,
  markdown: radiosMarkdown(heading, field, ['a', 'b'])
})

const arrivalStatusField = {
  name: 'arrivalStatus',
  mandatory: false,
  gateRead: false,
  controls: ['arrivalStatus']
}

const arrivalStatusRecord = (
  options = ['already-arrived', 'not-yet-arrived']
) => ({
  page: { id: 'arrival-status', slug: 'arrival-status' },
  fields: [arrivalStatusField],
  export: {
    fields: [
      {
        name: 'arrivalStatus',
        options: options.map((value) => ({ value, label: value }))
      }
    ]
  }
})

const takenFormWithNote = () => ({
  id: 'arrival-status',
  yaml: 'sessionKey: statusPage',
  markdown: `---
type: form
fields:
  - name: arrivalStatus
    label: Status
  - name: note
    label: Note
button: Continue
---

# Heading
`,
  record: arrivalStatusRecord()
})

const requirementsCitingReq1 = () => ({
  pages: { 'arrival-status': [{ id: 'req-1', title: 'Arrival' }] }
})

const overlayWithPages = ({ temp, entries, files = {}, pin }) => {
  const overlaysDir = writeOverlayFolder({ set: 'high-risk-plants', entries })
  temp.track(overlaysDir)
  for (const [name, content] of Object.entries(files)) {
    writeFileIn(
      path.join(overlaysDir, 'high-risk-plants'),
      name,
      JSON.stringify(content)
    )
  }
  const inventoryFile = path.join(temp.tempDir('checkout'), 'inventory.json')
  fs.writeFileSync(
    inventoryFile,
    JSON.stringify([
      { id: 'arrival-status', slug: 'arrival-status' },
      { id: 'arrival-details', slug: 'arrival-details' }
    ])
  )
  return { id: 'high-risk-plants', pin, overlaysDir, inventoryFile }
}

/**
 * A checkout folder with the prototype's govuk-frontend under
 * `node_modules` and an `inventory.json` of `inventoryRows`, tracked in
 * `tempDirs` for removal. Returns `{ checkoutDir, inventoryFile }`.
 */
const checkoutWithGovukFrontend = ({ tempDirs, inventoryRows }) => {
  const checkoutDir = makeTempDir('checkout')
  tempDirs.push(checkoutDir)
  fs.mkdirSync(path.join(checkoutDir, 'node_modules'))
  fs.symlinkSync(
    path.dirname(require.resolve('govuk-frontend/package.json')),
    path.join(checkoutDir, 'node_modules', 'govuk-frontend')
  )
  const inventoryFile = path.join(checkoutDir, 'inventory.json')
  fs.writeFileSync(inventoryFile, JSON.stringify(inventoryRows))
  return { checkoutDir, inventoryFile }
}

module.exports = {
  writeOverlayFolder,
  radiosMarkdown,
  newPageEntry,
  arrivalStatusRecord,
  takenFormWithNote,
  requirementsCitingReq1,
  overlayWithPages,
  writeFileIn,
  checkoutWithGovukFrontend,
  journeyYamlOf
}
