#!/usr/bin/env node
/**
 * Takes the changes DEFRA/content-driven-prototype has made since the commit
 * recorded in upstream.json, as a three-way merge file by file: the recorded
 * commit is the base, the working tree is ours and upstream's branch is
 * theirs.
 *
 *   npm run sync:upstream [-- --dry-run] [--upstream <path to a clone>]
 *
 * It works on the current branch and never commits, pushes or opens a pull
 * request. Where both sides changed the same lines it leaves conflict
 * markers and lists the file. Paths listed under `excluded` in upstream.json
 * are never touched.
 */

const fs = require('fs')
const path = require('path')
const {
  readAt,
  headCommit,
  changedBetween,
  mergeContents,
  cloneUpstream
} = require('./git')
const { formatSummary } = require('./summary')

const UPSTREAM_RECORD = 'upstream.json'

function isExcluded(file, excluded) {
  return excluded.some(
    (entry) => file === entry || file.startsWith(entry.replace(/\/?$/, '/'))
  )
}

function readRecord(repoRoot) {
  return JSON.parse(
    fs.readFileSync(path.join(repoRoot, UPSTREAM_RECORD), 'utf8')
  )
}

function writeRecord(repoRoot, record) {
  fs.writeFileSync(
    path.join(repoRoot, UPSTREAM_RECORD),
    `${JSON.stringify(record, null, 2)}\n`
  )
}

function readOurs(repoRoot, file) {
  const target = path.join(repoRoot, file)
  return fs.existsSync(target) ? fs.readFileSync(target) : null
}

function writeOurs(repoRoot, file, content) {
  const target = path.join(repoRoot, file)
  fs.mkdirSync(path.dirname(target), { recursive: true })
  fs.writeFileSync(target, content)
}

function planChange({ repoRoot, upstreamDir, record, to, change }) {
  const { status, file } = change
  const base = readAt(upstreamDir, record.commit, file)
  const theirs = readAt(upstreamDir, to, file)
  const ours = readOurs(repoRoot, file)

  if (status === 'D') {
    if (ours === null) {
      return { kind: 'removed', file, apply: () => {} }
    }
    if (base && ours.equals(base)) {
      return {
        kind: 'removed',
        file,
        apply: () => fs.rmSync(path.join(repoRoot, file))
      }
    }
    return { kind: 'conflict', file, reason: 'deleted upstream, changed here' }
  }

  if (ours === null) {
    if (status === 'M') {
      return {
        kind: 'conflict',
        file,
        reason: 'changed upstream, deleted here'
      }
    }
    return {
      kind: 'added',
      file,
      apply: () => writeOurs(repoRoot, file, theirs)
    }
  }
  if (ours.equals(theirs)) {
    return { kind: 'unchanged', file, apply: () => {} }
  }
  if (base && ours.equals(base)) {
    return {
      kind: 'updated',
      file,
      apply: () => writeOurs(repoRoot, file, theirs)
    }
  }
  const { merged, conflicts } = mergeContents({
    ours,
    base: base || Buffer.alloc(0),
    theirs
  })
  if (conflicts > 0) {
    return {
      kind: 'conflict',
      file,
      reason: `${conflicts} conflict${conflicts === 1 ? '' : 's'} with our changes`,
      apply: () => writeOurs(repoRoot, file, merged)
    }
  }
  return {
    kind: 'updated',
    file,
    apply: () => writeOurs(repoRoot, file, merged)
  }
}

/**
 * Merge the upstream clone at `upstreamDir` into the repo at `repoRoot`.
 * Returns { from, to, added, updated, removed, excludedChanged, conflicts }.
 */
function syncUpstream({ repoRoot, upstreamDir, dryRun = false }) {
  const record = readRecord(repoRoot)
  const to = headCommit(upstreamDir, record.branch)
  const result = {
    from: record.commit,
    to,
    added: [],
    updated: [],
    removed: [],
    excludedChanged: [],
    conflicts: []
  }
  if (to === record.commit) {
    return result
  }

  for (const change of changedBetween(upstreamDir, record.commit, to)) {
    if (isExcluded(change.file, record.excluded)) {
      result.excludedChanged.push(change.file)
      continue
    }
    const plan = planChange({ repoRoot, upstreamDir, record, to, change })
    if (plan.kind === 'unchanged') {
      continue
    }
    if (plan.kind === 'conflict') {
      result.conflicts.push({ file: plan.file, reason: plan.reason })
    } else {
      result[plan.kind].push(plan.file)
    }
    if (!dryRun && plan.apply) {
      plan.apply()
    }
  }

  if (!dryRun) {
    writeRecord(repoRoot, { ...record, commit: to })
  }
  return result
}

function parseArguments(argv) {
  const upstreamIndex = argv.indexOf('--upstream')
  return {
    dryRun: argv.includes('--dry-run'),
    upstreamDir: upstreamIndex === -1 ? null : argv[upstreamIndex + 1]
  }
}

function main(argv) {
  const repoRoot = path.join(__dirname, '../..')
  const { dryRun, upstreamDir } = parseArguments(argv)
  const record = readRecord(repoRoot)
  const clone = upstreamDir || cloneUpstream(record.repository, record.branch)
  try {
    const result = syncUpstream({ repoRoot, upstreamDir: clone, dryRun })
    console.log(formatSummary(result, { dryRun }))
  } finally {
    if (!upstreamDir) {
      fs.rmSync(clone, { recursive: true, force: true })
    }
  }
}

if (require.main === module) {
  main(process.argv.slice(2))
}

module.exports = { syncUpstream, isExcluded }
