// From DEFRA/content-driven-prototype and DEFRA/nrf-prototypes (MIT/OGL, see LICENSES/)

const fs = require('fs')
const path = require('path')
const { execFile, execFileSync } = require('child_process')
const { pageChangedSinceHandoff, stampYamlKey } = require('./handoff-changes')

const REPO_ROOT = path.join(__dirname, '../../..')
const CONTENT_DIR = path.join(REPO_ROOT, 'content')
const MANIFEST_FILE = path.join(REPO_ROOT, 'app/data/content-history.json')
const DATE_RE = /^\d{4}-\d{2}-\d{2}$/
const LABELS = {
  ready: 'Ready for development',
  changed: 'Changed since handoff'
}
const GIT_READ_MS = 10 * 1000
const GIT_OPTIONS = {
  cwd: REPO_ROOT,
  encoding: 'utf8',
  maxBuffer: 64 * 1024 * 1024,
  windowsHide: true
}

let gitAvailable = null
let manifestCache = { mtimeMs: null, manifest: null }

function isHandoffDate(value) {
  return typeof value === 'string' && DATE_RE.test(value)
}

function tagFor(journeyId, on) {
  return `handoff/${journeyId}/${on}`
}

const LATEST = 'latest'

function frozenUrlFor(journeyId, pageId) {
  return `/handoffs/${journeyId}/${LATEST}/${pageId}`
}

function datedUrlFor(journeyId, on, pageId) {
  return `/handoffs/${journeyId}/${on}/${pageId}`
}

function git(args, options = {}) {
  const exec = options.exec || execFileSync
  try {
    return exec('git', args, {
      cwd: REPO_ROOT,
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'ignore']
    }).trim()
  } catch (error) {
    return null
  }
}

function httpsUrlOfRemote(remote) {
  if (!remote) {
    return null
  }
  const ssh = remote.match(/^[\w.-]+@([^:]+):(.+?)(\.git)?$/)
  if (ssh) {
    return `https://${ssh[1]}/${ssh[2]}`
  }
  return remote.replace(/\.git$/, '').replace(/\/$/, '')
}

let repoUrlCache

function repoUrl() {
  if (process.env.REPO_URL) {
    return process.env.REPO_URL.replace(/\/$/, '')
  }
  if (repoUrlCache === undefined) {
    repoUrlCache = httpsUrlOfRemote(git(['remote', 'get-url', 'origin']))
  }
  if (repoUrlCache) {
    return repoUrlCache
  }
  const manifest = readManifest()
  return (manifest && manifest.repoUrl) || null
}

function hasGit(options = {}) {
  if (options.exec) {
    return true
  }
  if (gitAvailable === null) {
    gitAvailable = git(['rev-parse', '--is-inside-work-tree']) === 'true'
  }
  return gitAvailable
}

const indentOf = (line) => line.match(/^\s*/)[0].length
const isBlank = (line) => !line.trim()

function endOfEntry(lines, start, dashIndent) {
  let end = start + 1
  while (
    end < lines.length &&
    (isBlank(lines[end]) || indentOf(lines[end]) > dashIndent)
  ) {
    end++
  }
  while (end > start + 1 && isBlank(lines[end - 1])) {
    end--
  }
  return end
}

function findEntry(lines, pageId) {
  const pagesAt = lines.findIndex((line) => /^pages:\s*(#.*)?$/.test(line))
  if (pagesAt === -1) {
    return null
  }
  const idPattern = /^(\s*-\s+)id:\s*['"]?([^'"#\s]+)['"]?\s*(#.*)?$/
  let dashIndent = null
  for (let i = pagesAt + 1; i < lines.length; i++) {
    const line = lines[i]
    if (/^\S/.test(line) && !line.startsWith('#')) {
      return null
    }
    const match = line.match(idPattern)
    if (!match) {
      continue
    }
    if (dashIndent === null) {
      dashIndent = indentOf(line)
    }
    if (indentOf(line) !== dashIndent || match[2] !== pageId) {
      continue
    }
    const keyColumn = match[1].length
    const end = endOfEntry(lines, i, dashIndent)
    const keyPattern = new RegExp(`^ {${keyColumn}}handoff:`)
    let handoffAt = -1
    for (let j = i + 1; j < end; j++) {
      if (keyPattern.test(lines[j])) {
        handoffAt = j
      }
    }
    return { start: i, end, keyColumn, handoffAt }
  }
  return null
}

function handoffLine(yamlText, pageId) {
  const entry = findEntry(yamlText.split('\n'), pageId)
  return entry && entry.handoffAt !== -1 ? entry.handoffAt + 1 : null
}

let cachedGitState = null
let refreshing = null
let refreshAgain = false

const gitPath = (file) => file.split(path.sep).join('/')
const isZeroCommit = (commit) => !commit || /^0+$/.test(commit)

const BATCH_HEADER = /^[0-9a-f]{40} blob (\d+)\n/

function textsOfBatch(output, keys) {
  const texts = new Map()
  let rest = Buffer.from(output || '', 'utf8')
  for (const key of keys) {
    const header = BATCH_HEADER.exec(rest.toString('latin1', 0, 64))
    if (!header) {
      rest = rest.subarray(rest.indexOf('\n') + 1)
      continue
    }
    const start = header[0].length
    const end = start + Number(header[1])
    texts.set(key, rest.toString('utf8', start, end))
    rest = rest.subarray(end + 1)
  }
  return texts
}

const JOURNEY_FOLDERS = ['content', 'app/views', 'app/lib']
const JOURNEY_FOLDER = new RegExp(`^(?:${JOURNEY_FOLDERS.join('|')})/([^/]+)/`)

function journeyFolderOwner(file) {
  const match = file.match(JOURNEY_FOLDER)
  return match ? match[1] : null
}

function* readBlameOf(journeyId) {
  let text
  try {
    text = fs.readFileSync(
      path.join(CONTENT_DIR, journeyId, 'journey.yaml'),
      'utf8'
    )
  } catch (error) {
    return null
  }
  if (!/^\s*handoff:/m.test(text)) {
    return null
  }
  const blame = yield [
    'blame',
    '--porcelain',
    '--',
    `content/${journeyId}/journey.yaml`
  ]
  const lines = []
  const times = new Map()
  let commit = null
  let lineNo = 0
  for (const line of (blame || '').split('\n')) {
    const header = line.match(/^([0-9a-f]{40}) \d+ (\d+)(?: \d+)?$/)
    if (header) {
      commit = header[1]
      lineNo = Number(header[2])
    } else if (line.startsWith('committer-time ')) {
      times.set(commit, Number(line.slice('committer-time '.length)))
    } else if (line.startsWith('\t')) {
      lines[lineNo - 1] = { commit, text: line.slice(1) }
    }
  }
  for (const line of lines) {
    if (line) {
      const time = times.get(line.commit)
      line.at = time ? new Date(time * 1000).toISOString() : null
    }
  }
  return lines
}

function* readBlobsAt(commits, files) {
  const asked = commits.flatMap((commit) =>
    files.map((file) => `${commit}:${file}`)
  )
  const objects = yield {
    args: ['cat-file', '--batch-check=%(objectname)'],
    input: asked.length ? `${asked.join('\n')}\n` : ''
  }
  const blobs = new Map()
  const answers = (objects || '').split('\n')
  asked.forEach((key, i) => {
    if (/^[0-9a-f]{40}$/.test(answers[i] || '')) {
      blobs.set(key, answers[i])
    }
  })
  return blobs
}

function* readGitState() {
  let ids = []
  try {
    ids = fs.readdirSync(CONTENT_DIR).sort()
  } catch (err) {
    console.warn('Could not read content folder %s', CONTENT_DIR, err)
  }
  const [contentFolder, ...codeFolders] = JOURNEY_FOLDERS
  const journeyFolders = [
    contentFolder,
    ...ids.flatMap((id) => codeFolders.map((folder) => `${folder}/${id}`))
  ]

  const status = yield [
    'status',
    '--porcelain',
    '-z',
    '--untracked-files=all',
    '--',
    ...journeyFolders
  ]
  const uncommitted = new Set()
  const entries = (status || '').split('\0')
  for (let i = 0; i < entries.length; i++) {
    if (entries[i].length > 3) {
      uncommitted.add(entries[i].slice(3))
      // A rename or copy is followed by the path it came from
      if (/^[RC]/.test(entries[i])) {
        i++
      }
    }
  }

  const newestFirstLog = yield [
    'log',
    '--format=%x01%cI',
    '--name-only',
    '--',
    ...journeyFolders
  ]
  const lastChanged = new Map()
  const journeyUpdated = new Map()
  let date = null
  for (const line of (newestFirstLog || '').split('\n')) {
    if (line.startsWith('\x01')) {
      date = line.slice(1)
    } else if (line && !lastChanged.has(line)) {
      lastChanged.set(line, date)
      const owner = journeyFolderOwner(line)
      if (owner && !journeyUpdated.has(owner)) {
        journeyUpdated.set(owner, date)
      }
    }
  }

  const blamed = new Map()
  const stampCommits = new Set()
  for (const id of ids) {
    const lines = yield* readBlameOf(id)
    if (!lines) {
      continue
    }
    for (const line of lines) {
      if (
        line &&
        /^\s*handoff:/.test(line.text) &&
        !isZeroCommit(line.commit)
      ) {
        stampCommits.add(line.commit)
      }
    }
    blamed.set(id, lines)
  }

  const files = [...new Set([...lastChanged.keys(), ...uncommitted])]
    .filter((file) => file.startsWith('content/'))
    .sort()
  const blobs = yield* readBlobsAt(['HEAD', ...[...stampCommits].sort()], files)

  const workingFiles = files.filter(
    (file) => uncommitted.has(file) && fs.existsSync(path.join(REPO_ROOT, file))
  )
  const workingHashes = yield {
    args: ['hash-object', '--stdin-paths'],
    input: workingFiles.length ? `${workingFiles.join('\n')}\n` : ''
  }
  const workingBlobs = new Map()
  const hashes = (workingHashes || '').split('\n')
  workingFiles.forEach((file, i) => {
    if (/^[0-9a-f]{40}$/.test(hashes[i] || '')) {
      workingBlobs.set(file, hashes[i])
    }
  })

  const yamlRequests = [...blamed.keys()].flatMap((id) =>
    [...stampCommits].sort().map((commit) => ({
      key: stampYamlKey(commit, id),
      object: `${commit}:content/${id}/journey.yaml`
    }))
  )
  const yamlObjects = yield {
    args: ['cat-file', '--batch'],
    input: yamlRequests.length
      ? `${yamlRequests.map(({ object }) => object).join('\n')}\n`
      : ''
  }
  const stampYaml = textsOfBatch(
    yamlObjects,
    yamlRequests.map(({ key }) => key)
  )

  return {
    at: Date.now(),
    uncommitted,
    lastChanged,
    journeyUpdated,
    blamed,
    blobs,
    files,
    workingBlobs,
    stampYaml
  }
}

function runSync(steps, exec = execFileSync) {
  let step = steps.next()
  while (!step.done) {
    const { args, input } = Array.isArray(step.value)
      ? { args: step.value }
      : step.value
    let out = null
    try {
      out = exec('git', args, {
        ...GIT_OPTIONS,
        input,
        stdio: ['pipe', 'pipe', 'ignore']
      })
    } catch (err) {
      console.warn('git %s failed', args.join(' '), err)
    }
    step = steps.next(typeof out === 'string' ? out : null)
  }
  return step.value
}

async function runAsync(steps) {
  let step = steps.next()
  while (!step.done) {
    const { args, input } = Array.isArray(step.value)
      ? { args: step.value }
      : step.value
    const out = await new Promise((resolve) => {
      const child = execFile('git', args, GIT_OPTIONS, (error, stdout) => {
        if (error) {
          console.warn('git %s failed', args.join(' '), error)
        }
        resolve(error ? null : stdout)
      })
      child.stdin.on('error', (error) => {
        console.warn('git %s could not read its input', args.join(' '), error)
      })
      child.stdin.end(input || '')
    })
    step = steps.next(out)
  }
  return step.value
}

function refreshHistory() {
  if (!hasGit()) {
    return Promise.resolve()
  }
  if (refreshing) {
    refreshAgain = true
    return refreshing
  }
  refreshing = (async () => {
    do {
      refreshAgain = false
      try {
        cachedGitState = await runAsync(readGitState())
      } catch (error) {
        console.warn('Handoff history: git read failed', error)
      }
    } while (refreshAgain)
    refreshing = null
  })()
  return refreshing
}

function currentGitState() {
  if (!cachedGitState) {
    cachedGitState = runSync(readGitState())
  } else if (!refreshing && Date.now() - cachedGitState.at > GIT_READ_MS) {
    refreshHistory()
  }
  return cachedGitState
}

function historyFromGitState(journey, page, gitState) {
  const file = gitPath(page.contentFile)
  const lines = gitState.blamed.get(journey.id) || []
  const yamlText = lines.map((line) => (line ? line.text : '')).join('\n')
  const line = handoffLine(yamlText, page.id)
  const stamp = line ? lines[line - 1] : null
  const stampCommit = stamp && !isZeroCommit(stamp.commit) ? stamp.commit : null
  const uncommitted = gitState.uncommitted.has(file)
  const changed =
    stampCommit !== null &&
    pageChangedSinceHandoff({
      gitState,
      stampCommit,
      pageFile: file,
      pageId: page.id,
      journeyId: journey.id,
      yamlText
    })
  return {
    stampedAt: stampCommit ? stamp.at : null,
    stampCommit,
    lastChanged: gitState.lastChanged.get(file) || null,
    changed,
    uncommitted,
    source: 'git'
  }
}

function readManifest(options = {}) {
  if (options.manifest !== undefined) {
    return options.manifest
  }
  let mtimeMs
  try {
    mtimeMs = fs.statSync(MANIFEST_FILE).mtimeMs
  } catch (error) {
    return null
  }
  if (manifestCache.manifest && manifestCache.mtimeMs === mtimeMs) {
    return manifestCache.manifest
  }
  try {
    const manifest = JSON.parse(fs.readFileSync(MANIFEST_FILE, 'utf8'))
    manifestCache = { mtimeMs, manifest }
    return manifest
  } catch (error) {
    return null
  }
}

function tagCommit(journeyId, on, options = {}) {
  const tag = tagFor(journeyId, on)
  const manifest = readManifest(options)
  if (manifest && manifest.tags) {
    return manifest.tags[tag] || null
  }
  if (!hasGit(options)) {
    return null
  }
  return (
    git(
      ['rev-parse', '--verify', '--quiet', `refs/tags/${tag}^{commit}`],
      options
    ) || null
  )
}

function collectTags() {
  const out = git([
    'for-each-ref',
    '--format=%(refname:short) %(objectname) %(*objectname)',
    'refs/tags/handoff/'
  ])
  const tags = {}
  for (const line of (out || '').split('\n')) {
    const [tag, object, target] = line.trim().split(/\s+/)
    if (tag && object) {
      tags[tag] = target || object
    }
  }
  return tags
}

function history(journey, page, options) {
  const key = `${journey.id}/${page.id}`
  const manifest = readManifest(options)
  if (manifest && manifest.pages && manifest.pages[key]) {
    return { ...manifest.pages[key], source: 'manifest' }
  }
  if (options.exec) {
    return historyFromGitState(
      journey,
      page,
      runSync(readGitState(), options.exec)
    )
  }
  if (hasGit()) {
    return historyFromGitState(journey, page, currentGitState())
  }
  return {
    stampedAt: null,
    stampCommit: null,
    lastChanged: null,
    changed: undefined,
    uncommitted: false,
    source: null
  }
}

function pageHandoff(journey, page, options = {}) {
  if (!isHandoffDate(page.handoff)) {
    return null
  }
  const detail = history(journey, page, options)
  const tag = tagFor(journey.id, page.handoff)
  const repo = repoUrl()
  return {
    id: page.id,
    path: page.path,
    contentFile: page.contentFile,
    on: page.handoff,
    tag,
    tagUrl: repo ? `${repo}/tree/${tag}` : null,
    fileUrl: repo ? `${repo}/blob/${tag}/${page.contentFile}` : null,
    frozenUrl: detail.stampCommit ? frozenUrlFor(journey.id, page.id) : null,
    datedUrl: detail.stampCommit
      ? datedUrlFor(journey.id, page.handoff, page.id)
      : null,
    label: detail.changed ? LABELS.changed : LABELS.ready,
    lastChangedOn: detail.lastChanged ? detail.lastChanged.slice(0, 10) : null,
    ...detail
  }
}

function journeyHandoffs(journey, options = {}) {
  return journey.pages
    .map((page) => pageHandoff(journey, page, options))
    .filter(Boolean)
    .sort((a, b) => (a.on < b.on ? 1 : a.on > b.on ? -1 : 0))
}

function localDate(date) {
  const pad = (n) => String(n).padStart(2, '0')
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`
}

function journeyFolderFiles(journeyId) {
  return JOURNEY_FOLDERS.flatMap((folder) => {
    const dir = path.join(REPO_ROOT, folder, journeyId)
    try {
      return fs
        .readdirSync(dir, { recursive: true })
        .map((file) => gitPath(path.join(folder, journeyId, String(file))))
    } catch (err) {
      if (err.code !== 'ENOENT') {
        console.warn('Could not list journey folder %s', dir, err)
      }
      return []
    }
  })
}

function newestModifiedOn(files) {
  let newest = null
  for (const file of files) {
    let stats
    try {
      stats = fs.statSync(path.join(REPO_ROOT, file))
    } catch (err) {
      if (err.code !== 'ENOENT') {
        console.warn('Could not read when %s was modified', file, err)
      }
      continue
    }
    if (stats.isFile() && (!newest || stats.mtimeMs > newest)) {
      newest = stats.mtimeMs
    }
  }
  return newest ? localDate(new Date(newest)) : null
}

function uncommittedJourneyDate(journeyId, gitState) {
  const uncommitted = [...gitState.uncommitted].filter(
    (file) => journeyFolderOwner(file) === journeyId
  )
  if (uncommitted.length) {
    return newestModifiedOn(uncommitted)
  }
  if (!gitState.journeyUpdated.has(journeyId)) {
    return newestModifiedOn(journeyFolderFiles(journeyId))
  }
  return null
}

function committedJourneyDate(journeyId, gitState) {
  const date = gitState.journeyUpdated.get(journeyId)
  return date ? date.slice(0, 10) : null
}

function journeyUpdatedOn(journeyId, options = {}) {
  let gitState = null
  if (options.exec) {
    gitState = runSync(readGitState(), options.exec)
  } else if (hasGit()) {
    gitState = currentGitState()
  }
  const uncommittedDate =
    gitState && uncommittedJourneyDate(journeyId, gitState)
  if (uncommittedDate) {
    return uncommittedDate
  }
  const manifest = readManifest(options)
  const recorded = manifest && manifest.journeys && manifest.journeys[journeyId]
  if (recorded) {
    return recorded.updatedOn
  }
  return gitState && committedJourneyDate(journeyId, gitState)
}

function collectHistory(journeys) {
  const gitState = runSync(readGitState())
  const pages = {}
  const journeyDates = {}
  for (const journey of journeys) {
    const date =
      uncommittedJourneyDate(journey.id, gitState) ||
      committedJourneyDate(journey.id, gitState)
    if (date) {
      journeyDates[journey.id] = { updatedOn: date }
    }
  }
  for (const journey of journeys) {
    for (const page of journey.pages) {
      if (!isHandoffDate(page.handoff)) {
        continue
      }
      const { stampedAt, stampCommit, lastChanged, changed, uncommitted } =
        historyFromGitState(journey, page, gitState)
      pages[`${journey.id}/${page.id}`] = {
        on: page.handoff,
        stampedAt,
        stampCommit,
        lastChanged,
        changed,
        uncommitted
      }
    }
  }
  return {
    generatedAt: new Date().toISOString(),
    repoUrl: repoUrl(),
    pages,
    journeys: journeyDates,
    tags: collectTags()
  }
}

module.exports = {
  REPO_ROOT,
  repoUrl,
  MANIFEST_FILE,
  LABELS,
  isHandoffDate,
  tagFor,
  LATEST,
  frozenUrlFor,
  datedUrlFor,
  git,
  hasGit,
  findEntry,
  handoffLine,
  tagCommit,
  pageHandoff,
  journeyHandoffs,
  journeyUpdatedOn,
  collectHistory,
  refreshHistory
}
