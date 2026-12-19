const fs = require('fs')
const path = require('path')

const { DATA_MAP, HEROKU } = require('./data-map')

const FIDELITY_FILE = 'docs/heroku-lift.md'

const LIFT_MARKER_PREFIX = 'lift'

const markersOf = (section, prefix) => ({
  start: `<!-- ${prefix}:${section}:start -->`,
  end: `<!-- ${prefix}:${section}:end -->`
})

const sectionBetweenMarkers = (text, section, prefix) => {
  const { start, end } = markersOf(section, prefix)
  const from = text.indexOf(start)
  const to = text.indexOf(end)
  if (from === -1 || to === -1 || to < from) {
    throw new Error(
      `${FIDELITY_FILE} has no ${start} and ${end} for the ${section} section`
    )
  }
  return { before: text.slice(0, from + start.length), after: text.slice(to) }
}

const writeSection = (
  text,
  section,
  lines,
  { prefix = LIFT_MARKER_PREFIX } = {}
) => {
  const { before, after } = sectionBetweenMarkers(text, section, prefix)
  return `${before}\n${lines.join('\n')}\n${after}`
}

const rowsOfSection = (text, section) => {
  const { start, end } = markersOf(section, LIFT_MARKER_PREFIX)
  return text
    .slice(text.indexOf(start) + start.length, text.indexOf(end))
    .split('\n')
    .filter((line) => line.startsWith('|'))
    .slice(2)
}

const table = (header, rows) => [
  `| ${header.join(' | ')} |`,
  `| ${header.map(() => '---').join(' | ')} |`,
  ...rows.map((row) => `| ${row.join(' | ')} |`)
]

const versionsRows = ({ versions, latest }) =>
  versions.map((version) => [
    version.indexName || '',
    `\`${version.basePath}\``,
    `\`app/views/heroku/${version.viewFolder}/\``,
    version.viewFolder === latest ? 'latest' : ''
  ])

const notLiftedRows = (notLifted) =>
  notLifted.map(({ path: notLiftedPath, reason }) => [
    `\`${notLiftedPath}\``,
    reason
  ])

const clashRows = (clashes) =>
  clashes.map(({ path: clashPath, answeredBy, winner }) => [
    `\`${clashPath}\``,
    answeredBy,
    winner
  ])

const convertedChangeRows = ({ existing, changes, from, to }) => {
  const added = changes.map(
    ({ page, status }) =>
      `| \`${page}\` | ${status} | ${from.slice(0, 9)}..${to.slice(0, 9)} |`
  )
  return [...new Set([...existing, ...added])]
}

const dataRows = () =>
  DATA_MAP.map(({ subject, source, reads, why }) => [
    subject,
    source === HEROKU ? 'Heroku' : 'Real services',
    source === HEROKU ? why : reads
  ])

const writeFidelityTable = ({
  repoRoot,
  record,
  clashes,
  convertedChanges,
  from
}) => {
  const file = path.join(repoRoot, FIDELITY_FILE)
  let text = fs.readFileSync(file, 'utf8')
  text = writeSection(
    text,
    'versions',
    table(
      ['Heroku index', 'Base path', 'View folder', 'Latest'],
      versionsRows(record)
    )
  )
  text = writeSection(
    text,
    'not-lifted',
    table(['Heroku path', 'Why'], notLiftedRows(record.notLifted))
  )
  text = writeSection(
    text,
    'clashes',
    table(['Path', 'Also answered by', 'Who wins'], clashRows(clashes))
  )
  text = writeSection(
    text,
    'data',
    table(['Heroku data', 'Comes from', 'What it reads, or why'], dataRows())
  )
  const existing = rowsOfSection(text, 'converted-changes')
  text = writeSection(text, 'converted-changes', [
    '| Page | Change in Heroku | Heroku commits |',
    '| --- | --- | --- |',
    ...convertedChangeRows({
      existing,
      changes: convertedChanges,
      from,
      to: record.commit
    })
  ])
  fs.writeFileSync(file, text)
}

module.exports = {
  writeFidelityTable,
  writeSection,
  table,
  FIDELITY_FILE,
  rowsOfSection
}
