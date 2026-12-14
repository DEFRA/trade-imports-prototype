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

module.exports = {
  writeOverlayFolder,
  radiosMarkdown,
  writeFileIn,
  journeyYamlOf
}
