const fs = require('fs')
const path = require('path')
const { initRepo, commitFiles } = require('./git-repo')
const { writeJourney } = require('./content-folder')

const JOURNEY = 'old-journey'

const HUB_TEMPLATE = `{% extends "journey-engine/_page.html" %}
{% block pageBody %}
{{ govukInput({ id: "contactName", name: "contactName", label: { text: "Name" } }) }}
{{ govukInput({ id: "contactEmail", name: "contactEmail", label: { text: "Email" } }) }}
{% endblock %}
`

const radiosPage = `---
type: radios
hint: Choose one
options:
  - label: Animals
    value: animals
  - label: Plants
    value: plants
errors:
  required: Select what you are importing
button: Continue
---

# What are you importing?
`

const journeyFiles = ({ roundKey = '' } = {}) => ({
  yaml: `id: ${JOURNEY}
name: ${JOURNEY}
start: start
summaryPage: summary
${roundKey ? `${roundKey}\n` : ''}session:
  - consignmentKind
pages:
  - id: start
    next: consignment-kind
  - id: consignment-kind
    field: consignmentKind
    next: hub
  - id: hub
    template: ${JOURNEY}/hub
    links: []
    next: summary
  - id: summary
`,
  pages: {
    start: '---\ntype: start\n---\n\n# Start\n',
    'consignment-kind': radiosPage,
    hub: '---\ntype: custom\n---\n\n# Hub\n',
    summary: '---\ntype: check-answers\n---\n\n# Check your answers\n'
  }
})

/**
 * A git checkout holding a content journey, `old-journey`, with a start
 * page, a radios page, a custom page whose template names two controls, a
 * hook file and a view that is not a page template. The content is
 * committed unless `isContentCommitted` is false. `roundKey` is a line
 * added to the journey's own keys. Returns `{ repoRoot, journeyId }`.
 */
const contentJourneyRepo = ({ roundKey, isContentCommitted = true } = {}) => {
  const repoRoot = initRepo()
  commitFiles(
    repoRoot,
    {
      [`app/views/${JOURNEY}/hub.html`]: HUB_TEMPLATE,
      [`app/views/${JOURNEY}/plain.html`]: '<p>Plain</p>\n',
      [`app/lib/${JOURNEY}/hooks.js`]: 'module.exports = {}\n'
    },
    'add the journey files outside content'
  )
  writeJourney(
    path.join(repoRoot, 'content'),
    JOURNEY,
    journeyFiles({ roundKey })
  )
  if (isContentCommitted) {
    commitFiles(repoRoot, {}, 'port the journey content')
  }
  return { repoRoot, journeyId: JOURNEY }
}

const pageFileIn = (repoRoot, pageId) =>
  path.join(repoRoot, 'content', JOURNEY, 'pages', `${pageId}.md`)

const changeAndCommit = (repoRoot, pageId, text) =>
  commitFiles(
    repoRoot,
    { [path.relative(repoRoot, pageFileIn(repoRoot, pageId))]: text },
    `change ${pageId}`
  )

const changeWithoutCommitting = (repoRoot, pageId, text) =>
  fs.writeFileSync(pageFileIn(repoRoot, pageId), text)

module.exports = {
  contentJourneyRepo,
  changeAndCommit,
  changeWithoutCommitting,
  pageFileIn
}
