const fs = require('fs')
const path = require('path')
const { slugOf } = require('./plan')
const { annotatedResultOf, descriptionsOf, specsOf } = require('./verdict')

const SHORT_COMMIT_LENGTH = 7

const traceFolderOf = (journeyId, commit) =>
  `${slugOf(journeyId)}-${commit.slice(0, SHORT_COMMIT_LENGTH)}`

const traceFileOf = (slug) => `${slugOf(slug)}.zip`

const tracesOf = (report) =>
  specsOf(report?.suites).flatMap((spec) => {
    const { result, annotations } = annotatedResultOf(spec)
    const [journeyId] = descriptionsOf(annotations, 'Journey')
    const [slug] = descriptionsOf(annotations, 'Slug')
    const trace = (result?.attachments ?? []).find(
      (attachment) => attachment.name === 'trace' && attachment.path
    )
    return trace && journeyId && slug
      ? [{ journeyId, slug, from: trace.path }]
      : []
  })

const copyTraceSets = ({ report, commit, tracesRoot }) =>
  tracesOf(report).map(({ journeyId, slug, from }) => {
    const folder = path.join(tracesRoot, traceFolderOf(journeyId, commit))
    fs.mkdirSync(folder, { recursive: true })
    const to = path.join(folder, traceFileOf(slug))
    fs.copyFileSync(from, to)
    return to
  })

module.exports = { traceFolderOf, traceFileOf, copyTraceSets }
