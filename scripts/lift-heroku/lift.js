#!/usr/bin/env node
/**
 * Copies Heroku's prototype (defra-design/GB-notification-service) into this
 * one through the source map, applying the named transforms, and records the
 * commit in heroku.json. It never copies a converted page again, removes a
 * lifted file Heroku has deleted, and lists in docs/heroku-lift.md every
 * Heroku change to a converted page since the recorded commit.
 *
 *   npm run lift:heroku [-- --dry-run] [--heroku <path>] [--latest <version>]
 *
 * It works on the current branch and never commits or pushes.
 */

const fs = require('fs')
const path = require('path')
const { git, headCommit, changedBetween } = require('../sync-upstream/git')
const {
  SOURCE_MAP,
  NOT_LIFTED,
  FETCHED_FOLDER,
  isUnder,
  destinationsOf
} = require('./source-map')
const { filesNeeded } = require('./data-map')
const { transformText } = require('./transforms')
const { writeFidelityTable } = require('./fidelity')
const { currentClashes } = require('./clashes')

const RECORD_FILE = 'heroku.json'
const SERVICE_NAME_FILE = 'app/config.json'
const FIRST_LIFT_SOURCE = {
  repository: 'https://github.com/defra-design/GB-notification-service.git',
  branch: 'main'
}
const TEXT_KINDS = ['routes', 'script', 'view', 'sass']

const readRecord = (repoRoot) =>
  JSON.parse(fs.readFileSync(path.join(repoRoot, RECORD_FILE), 'utf8'))

const writeRecord = (repoRoot, record) =>
  fs.writeFileSync(
    path.join(repoRoot, RECORD_FILE),
    `${JSON.stringify(record, null, 2)}\n`
  )

const filesOf = (herokuDir) =>
  git(herokuDir, ['ls-files']).split('\n').filter(Boolean)

const refuseUnclassifiedTopLevel = (files) => {
  const classified = new Set(
    NOT_LIFTED.map((entry) => entry.path.split('/')[0]).concat('app')
  )
  const unclassified = [
    ...new Set(files.map((file) => file.split('/')[0]))
  ].filter((entry) => !classified.has(entry))
  if (unclassified.length > 0) {
    throw new Error(
      `Heroku has top-level paths that are neither lifted nor listed as not lifted: ${unclassified.join(', ')}`
    )
  }
}

const refuseMissingDataModules = (files) => {
  const missing = filesNeeded().filter((file) => !files.includes(file))
  if (missing.length > 0) {
    throw new Error(
      `The data map names Heroku files that Heroku does not have: ${missing.join(', ')}`
    )
  }
}

const rowFor = (file) =>
  SOURCE_MAP.find(
    (row) =>
      isUnder(file, row.from) &&
      !(row.leave ?? []).some((left) => isUnder(file, left)) &&
      (!row.only || row.only.test(file)) &&
      (!row.shallow || path.dirname(file) === row.from)
  )

const destinationOf = (row, file) =>
  file === row.from ? row.to : path.join(row.to, path.relative(row.from, file))

const liftedFiles = ({ herokuDir, files }) => {
  return files.flatMap((file) => {
    const row = rowFor(file)
    if (!row) {
      return []
    }
    const content = fs.readFileSync(path.join(herokuDir, file))
    return [
      {
        from: file,
        to: destinationOf(row, file),
        content: TEXT_KINDS.includes(row.kind)
          ? Buffer.from(
              transformText({
                text: content.toString('utf8'),
                kind: row.kind,
                from: file
              })
            )
          : content
      }
    ]
  })
}

const filesUnder = (folder) => {
  if (!fs.existsSync(folder)) {
    return []
  }
  return fs
    .readdirSync(folder, { withFileTypes: true, recursive: true })
    .filter((entry) => entry.isFile())
    .map((entry) => path.join(entry.parentPath, entry.name))
}

const staleFilesOf = ({ repoRoot, lifted, converted }) => {
  const kept = new Set(
    lifted.map((file) => file.to).filter((file) => !converted.includes(file))
  )
  const present = destinationsOf().flatMap((destination) =>
    fs.existsSync(path.join(repoRoot, destination)) &&
    fs.statSync(path.join(repoRoot, destination)).isFile()
      ? [destination]
      : filesUnder(path.join(repoRoot, destination)).map((file) =>
          path.relative(repoRoot, file)
        )
  )
  return [...new Set(present)].filter(
    (file) => !kept.has(file) && !isUnder(file, FETCHED_FOLDER)
  )
}

const versionsOf = ({ herokuDir, files }) =>
  files
    .filter((file) => /^app\/lib\/[^/]+-version\.js$/.test(file))
    .map((file) => {
      const text = fs.readFileSync(path.join(herokuDir, file), 'utf8')
      const basePath = text.match(/basePath:\s*(\w+)/)?.[1]
      return {
        file: path.basename(file),
        basePath: text.match(new RegExp(`const ${basePath} = '([^']+)'`))?.[1],
        viewFolder: text.match(/viewFolder:\s*'([^']+)'/)?.[1]
      }
    })

const indexNamesOf = ({ herokuDir, versions }) => {
  const index = fs.readFileSync(
    path.join(herokuDir, 'app/views/index.html'),
    'utf8'
  )
  return versions.map((version) => ({
    ...version,
    indexName: index.match(
      new RegExp(
        `title:\\s*\\{\\s*text:\\s*"([^"]+)"\\s*\\},[\\s\\S]{0,400}?href:\\s*"${version.basePath.replace(/[.]/g, '\\.')}[?"/]`
      )
    )?.[1]
  }))
}

const herokuSourceOf = (destination) => {
  const [row] = SOURCE_MAP.filter((candidate) =>
    isUnder(destination, candidate.to)
  ).sort((a, b) => b.to.length - a.to.length)
  return row
    ? path.join(row.from, path.relative(row.to, destination))
    : undefined
}

const convertedChangesOf = ({ herokuDir, record, to }) => {
  if (record.converted.length === 0) {
    return []
  }
  const changed = changedBetween(herokuDir, record.commit, to)
  return record.converted.flatMap((page) => {
    const change = changed.find((item) => item.file === herokuSourceOf(page))
    return change
      ? [{ page, status: change.status === 'D' ? 'deleted' : 'changed' }]
      : []
  })
}

const liftHeroku = ({
  repoRoot,
  herokuDir,
  source,
  previous,
  latest,
  dryRun = false
}) => {
  const latestVersion = latest ?? previous?.latest
  if (!latestVersion) {
    throw new Error(
      'A first lift needs --latest naming the version designers work in'
    )
  }
  const files = filesOf(herokuDir)
  refuseUnclassifiedTopLevel(files)
  refuseMissingDataModules(files)
  const to = headCommit(herokuDir, 'HEAD')
  const converted = previous?.converted ?? []
  const lifted = liftedFiles({ herokuDir, files })
  const result = {
    from: previous?.commit ?? null,
    to,
    copied: [],
    unchanged: [],
    removed: [],
    skippedConverted: [],
    convertedChanges: previous
      ? convertedChangesOf({ herokuDir, record: previous, to })
      : []
  }

  for (const file of lifted) {
    if (converted.includes(file.to)) {
      result.skippedConverted.push(file.to)
      continue
    }
    const target = path.join(repoRoot, file.to)
    if (fs.existsSync(target) && fs.readFileSync(target).equals(file.content)) {
      result.unchanged.push(file.to)
      continue
    }
    result.copied.push(file.to)
    if (!dryRun) {
      fs.mkdirSync(path.dirname(target), { recursive: true })
      fs.writeFileSync(target, file.content)
    }
  }

  for (const file of staleFilesOf({ repoRoot, lifted, converted })) {
    result.removed.push(file)
    if (!dryRun) {
      fs.rmSync(path.join(repoRoot, file))
    }
  }

  const config = JSON.parse(
    fs.readFileSync(path.join(herokuDir, SERVICE_NAME_FILE), 'utf8')
  )
  const versions = indexNamesOf({
    herokuDir,
    versions: versionsOf({ herokuDir, files })
  })
  const demoStartPaths = Object.fromEntries(
    Object.entries(previous?.demoStartPaths ?? {}).filter(([viewFolder]) =>
      versions.some((version) => version.viewFolder === viewFolder)
    )
  )
  result.record = {
    repository: previous?.repository ?? source.repository,
    branch: previous?.branch ?? source.branch,
    commit: to,
    serviceName: config.serviceName,
    serviceUrl: config.serviceUrl,
    latest: latestVersion,
    versions,
    converted,
    demoStartPaths,
    notLifted: NOT_LIFTED
  }
  if (!dryRun) {
    writeRecord(repoRoot, result.record)
  }
  return result
}

const formatSummary = (result, { dryRun }) => {
  const section = (title, items) =>
    items.length
      ? [
          `${title} (${items.length}):`,
          ...items.slice(0, 20).map((i) => `  ${i}`)
        ]
      : []
  return [
    `${dryRun ? 'Would lift' : 'Lifted'} Heroku ${result.from?.slice(0, 9) ?? 'nothing'}..${result.to.slice(0, 9)}`,
    ...section('Copied', result.copied),
    ...section('Removed', result.removed),
    ...section('Converted pages not copied', result.skippedConverted),
    ...section(
      'Converted pages Heroku changed',
      result.convertedChanges.map((change) => `${change.page} ${change.status}`)
    ),
    `Unchanged: ${result.unchanged.length}`
  ].join('\n')
}

const cloneHeroku = ({ repository, branch, previousCommit }) => {
  const dir = fs.mkdtempSync(path.join(require('os').tmpdir(), 'heroku-'))
  try {
    git(dir, [
      'clone',
      '--quiet',
      '--depth',
      '1',
      '--branch',
      branch,
      repository,
      dir
    ])
    if (previousCommit) {
      git(dir, ['fetch', '--quiet', '--depth', '1', 'origin', previousCommit])
    }
  } catch (err) {
    fs.rmSync(dir, { recursive: true, force: true })
    throw err
  }
  return dir
}

const valueOf = (argv, option, missingValueMessage) => {
  const position = argv.indexOf(option)
  if (position === -1) {
    return null
  }
  const value = argv[position + 1]
  if (value === undefined || value.startsWith('--')) {
    throw new Error(missingValueMessage)
  }
  return value
}

const parseArguments = (argv) => {
  return {
    dryRun: argv.includes('--dry-run'),
    herokuDir: valueOf(
      argv,
      '--heroku',
      '--heroku needs the path to a Heroku clone'
    ),
    latest: valueOf(argv, '--latest', '--latest needs a value') ?? undefined
  }
}

const main = (argv) => {
  const repoRoot = path.join(__dirname, '../..')
  const { dryRun, herokuDir, latest } = parseArguments(argv)
  const previous = fs.existsSync(path.join(repoRoot, RECORD_FILE))
    ? readRecord(repoRoot)
    : null
  const source = previous ?? FIRST_LIFT_SOURCE
  const clone =
    herokuDir ??
    cloneHeroku({
      ...source,
      previousCommit: previous?.converted.length ? previous.commit : null
    })
  try {
    const result = liftHeroku({
      repoRoot,
      herokuDir: clone,
      source,
      previous,
      latest,
      dryRun
    })
    if (!dryRun) {
      writeFidelityTable({
        repoRoot,
        record: result.record,
        clashes: currentClashes({ repoRoot }),
        convertedChanges: result.convertedChanges,
        from: result.from ?? result.to
      })
    }
    console.log(formatSummary(result, { dryRun }))
  } finally {
    if (!herokuDir) {
      fs.rmSync(clone, { recursive: true, force: true })
    }
  }
}

if (require.main === module) {
  main(process.argv.slice(2))
}

module.exports = { liftHeroku, formatSummary, parseArguments }
