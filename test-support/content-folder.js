const fs = require('fs')
const os = require('os')
const path = require('path')

function makeTempDir(prefix) {
  return fs.mkdtempSync(path.join(os.tmpdir(), `${prefix}-`))
}

function removeTempDir(dir) {
  fs.rmSync(dir, { recursive: true, force: true })
}

function trackTempDirs() {
  const created = []
  return {
    tempDir(prefix) {
      const dir = makeTempDir(prefix)
      created.push(dir)
      return dir
    },
    track(dir) {
      created.push(dir)
    },
    removeAll() {
      created.splice(0).forEach(removeTempDir)
    }
  }
}

/**
 * A content folder laid out like content/, built from
 * { <journeyId>: { yaml, pages: { <pageId>: <markdown> } } }.
 */
function writeContentFolder(journeys) {
  const contentDir = makeTempDir('content')
  for (const [id, journey] of Object.entries(journeys)) {
    writeJourney(contentDir, id, journey)
  }
  return contentDir
}

function writeJourney(contentDir, id, { yaml, pages }) {
  const journeyDir = path.join(contentDir, id)
  fs.mkdirSync(path.join(journeyDir, 'pages'), { recursive: true })
  fs.writeFileSync(path.join(journeyDir, 'journey.yaml'), yaml)
  for (const [pageId, markdown] of Object.entries(pages)) {
    fs.writeFileSync(path.join(journeyDir, 'pages', `${pageId}.md`), markdown)
  }
}

/**
 * A small journey that loads: a start page, one radios question and a
 * summary page. `summaryRowCondition` is the YAML of the row's `when`.
 */
function loadableJourney(
  id,
  { optionLabel = 'Yes', summaryRowCondition } = {}
) {
  const rowWhen = summaryRowCondition
    ? `\n    when: ${summaryRowCondition}`
    : ''
  return {
    yaml: `id: ${id}
name: ${id}
start: start
summaryPage: summary
preview:
  data:
    choice: yes
pages:
  - id: start
    next: choice
  - id: choice
    field: choice
    sessionKey: choice
    next: summary
  - id: summary
`,
    pages: {
      start: '---\ntype: start\n---\n\n# Start\n',
      choice: `---
type: radios
options:
  - label: ${optionLabel}
    value: yes
errors:
  required: Select an option
---

# Pick one
`,
      summary: `---
type: check-answers
rows:
  - key: Choice
    value: '{{ choice }}'${rowWhen}
---

# Check your answers
`
    }
  }
}

function brokenJourney(id) {
  return {
    yaml: `id: ${id}
name: ${id}
start: nowhere
pages:
  - id: start
    next: missing-page
`,
    pages: { start: '---\ntype: start\n---\n\n# Start\n' }
  }
}

module.exports = {
  makeTempDir,
  removeTempDir,
  trackTempDirs,
  writeContentFolder,
  writeJourney,
  loadableJourney,
  brokenJourney
}
