const fs = require('fs')
const path = require('path')
const { slugOf } = require('./plan')
const { annotatedResultOf, descriptionsOf, specsOf } = require('./verdict')

const SHORT_COMMIT_LENGTH = 7
const INDEX_FILE = 'index.json'

const traceFolderOf = (journeyId, commit) =>
  `${slugOf(journeyId)}-${commit.slice(0, SHORT_COMMIT_LENGTH)}`

const handoffTraceFolderOf = (journeyId, date) =>
  `${slugOf(journeyId)}-handoff-${date}`

const traceFileOf = (slug) => `${slugOf(slug)}.zip`

const traceEntryOf = (spec) => {
  const passedStatuses = new Set(['expected', 'passed'])
  const { test, result, annotations } = annotatedResultOf(spec)
  const [journeyId] = descriptionsOf(annotations, 'Journey')
  const [slug] = descriptionsOf(annotations, 'Slug')
  const trace = (result?.attachments ?? []).find(
    (attachment) => attachment.name === 'trace' && attachment.path
  )
  return trace && journeyId && slug
    ? {
        journeyId,
        slug,
        from: trace.path,
        test: [spec.suiteTitle, spec.title].filter(Boolean).join(' › '),
        status: passedStatuses.has(test.status) ? 'passed' : 'failed',
        pages: descriptionsOf(annotations, 'Page reached')
      }
    : null
}

const tracesOf = (report) =>
  specsOf(report?.suites).flatMap((spec) => traceEntryOf(spec) ?? [])

const writeIndex = (folder, entries) => {
  fs.writeFileSync(
    path.join(folder, INDEX_FILE),
    `${JSON.stringify(
      entries.map(({ slug, journeyId, test, status, pages }) => ({
        file: traceFileOf(slug),
        spec: journeyId,
        test,
        status,
        pages
      })),
      null,
      2
    )}\n`
  )
}

const copyTraceSets = ({ report, tracesRoot, folderOf }) => {
  const byFolder = Object.groupBy(tracesOf(report), ({ journeyId }) =>
    folderOf(journeyId)
  )
  return Object.entries(byFolder).flatMap(([folderName, entries]) => {
    const folder = path.join(tracesRoot, folderName)
    fs.mkdirSync(folder, { recursive: true })
    writeIndex(folder, entries)
    return entries.map(({ slug, from }) => {
      const to = path.join(folder, traceFileOf(slug))
      fs.copyFileSync(from, to)
      return to
    })
  })
}

module.exports = {
  INDEX_FILE,
  traceFolderOf,
  handoffTraceFolderOf,
  traceFileOf,
  copyTraceSets
}
