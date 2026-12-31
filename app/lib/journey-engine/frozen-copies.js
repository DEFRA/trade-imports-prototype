// From DEFRA/content-driven-prototype and DEFRA/nrf-prototypes (MIT/OGL, see LICENSES/)
/**
 * Journey engine: frozen copies of handoffs
 *
 * A frozen copy is the content/ folder as it was at the commit that wrote a
 * page's handoff line, extracted with `git archive` into a folder laid out
 * like the repository (<frozen copy>/content/<journey>/...) and mounted at
 * /handoffs/<journey>/<date>/<page>. Only the content (copy, options, errors,
 * flow) is frozen; templates, hooks and the engine are today's.
 *
 * A frozen copy is looked up first in app/data/handoffs/<commit> (baked at
 * build time, for a deployment with no .git folder), then extracted on demand
 * into .tmp/handoffs/<commit>.
 */

const fs = require('fs')
const path = require('path')
const { execFileSync } = require('child_process')
const { loadJourney } = require('./loader')
const { longDate } = require('./dates')
const { isStructuredPreview } = require('./preview-params')
const {
  REPO_ROOT,
  repoUrl,
  isHandoffDate,
  tagFor,
  hasGit,
  tagCommit,
  journeyHandoffs,
  LATEST
} = require('./history')

const BAKED_ROOT = path.join(REPO_ROOT, 'app/data/handoffs')
const LOCAL_ROOT = path.join(REPO_ROOT, '.tmp/handoffs')
const SHA_RE = /^[0-9a-f]{40}$/
const MOUNT = '/handoffs'

function basePathFor(journeyId, on) {
  return `${MOUNT}/${journeyId}/${on}`
}

/**
 * The folder holding a commit's frozen copy (it contains content/), looking in
 * the baked folder first and then the local cache, or null.
 */
function frozenCopyDir(commit) {
  if (!SHA_RE.test(commit)) {
    return null
  }
  for (const root of [BAKED_ROOT, LOCAL_ROOT]) {
    const dir = path.join(root, commit)
    if (fs.existsSync(path.join(dir, 'content'))) {
      return dir
    }
  }
  return null
}

/**
 * Extract content/ at `commit` into <root>/<commit>/content with git
 * archive. Written next to its final name and renamed into place, so a
 * request arriving mid-extraction never sees a half-written frozen copy.
 * Returns the frozen copy folder.
 */
function extractFrozenCopy(commit, root) {
  if (!SHA_RE.test(commit)) {
    throw new Error(`Not a commit: ${commit}`)
  }
  const dest = path.join(root, commit)
  if (fs.existsSync(path.join(dest, 'content'))) {
    return dest
  }
  const archive = execFileSync(
    'git',
    ['archive', '--format=tar', commit, '--', 'content'],
    {
      cwd: REPO_ROOT,
      maxBuffer: 64 * 1024 * 1024,
      stdio: ['ignore', 'pipe', 'pipe']
    }
  )
  const staging = `${dest}.${process.pid}.${Date.now()}`
  fs.mkdirSync(staging, { recursive: true })
  try {
    execFileSync('tar', ['-x', '-C', staging], {
      input: archive,
      stdio: ['pipe', 'ignore', 'pipe']
    })
    fs.mkdirSync(root, { recursive: true })
    fs.renameSync(staging, dest)
  } catch (error) {
    fs.rmSync(staging, { recursive: true, force: true })
    // Another request finished first
    if (fs.existsSync(path.join(dest, 'content'))) {
      return dest
    }
    throw error
  }
  return dest
}

/**
 * The frozen copy folder for a commit, extracting it locally when git is
 * available. Null when it cannot be had (no git and not baked).
 */
function ensureFrozenCopy(commit) {
  const existing = frozenCopyDir(commit)
  if (existing) {
    return existing
  }
  if (!hasGit()) {
    return null
  }
  try {
    return extractFrozenCopy(commit, LOCAL_ROOT)
  } catch (error) {
    console.warn(`Could not extract a frozen copy of ${commit}`, error)
    return null
  }
}

/**
 * Which commit holds the journey "as handed over on `date`", for a visit
 * that starts on `pageId`:
 *
 *   1. that page's own handoff commit, when it is stamped with the date
 *      (exact, even when two pages got the same date in different pushes);
 *   2. else the newest handoff commit among the pages stamped with the date
 *      (so Continue keeps working inside the frozen copy);
 *   3. else the commit the tag handoff/<journey>/<date> points at, which
 *      keeps an old URL alive after the page is handed over again.
 *
 * Returns { commit, via } or null. `options` are history.js's test hooks.
 */
function resolveHandoffCommit(journeyId, date, pageId, options = {}) {
  const live = loadJourney(journeyId)
  const stamped = journeyHandoffs(live, options).filter(
    (item) => item.on === date && item.stampCommit
  )
  const own = stamped.find((item) => item.id === pageId)
  if (own) {
    return { commit: own.stampCommit, via: 'page' }
  }
  const newest = stamped.sort((a, b) =>
    (b.stampedAt || '').localeCompare(a.stampedAt || '')
  )[0]
  if (newest) {
    return { commit: newest.stampCommit, via: 'date' }
  }
  const tagged = tagCommit(journeyId, date, options)
  if (tagged) {
    return { commit: tagged, via: 'tag' }
  }
  return null
}

/**
 * Gives each page of the frozen `journey` the sample states (`preview:
 * variants:`) its page in the `live` journey has and it lacks, so a state
 * added after the handoff opens on the frozen page. States the frozen page
 * has keep their own answers.
 */
function borrowSampleStates(journey, live) {
  for (const page of journey.pages) {
    const livePage = live.byId.get(page.id)
    const liveStates = livePage?.preview?.variants || []
    if (!liveStates.length) {
      continue
    }
    const preview = page.preview || {}
    const own = isStructuredPreview(preview) ? preview : { data: preview }
    const ownStateIds = new Set((own.variants || []).map((state) => state.id))
    const added = liveStates.filter((state) => !ownStateIds.has(state.id))
    if (added.length) {
      page.preview = { ...own, variants: [...(own.variants || []), ...added] }
    }
  }
}

/**
 * A frozen copy of the journey mounted at /handoffs/<journey>/<date>, or
 * { error, status } when there is nothing to show. `date` is a handoff date
 * or `latest`.
 */
function loadFrozenJourney(journeyId, date, options = {}) {
  const { pageId = null, ...historyOptions } = options
  const latest = date === LATEST
  if (!latest && !isHandoffDate(date)) {
    return { error: `${date} is not a date written YYYY-MM-DD`, status: 404 }
  }
  let live
  try {
    live = loadJourney(journeyId)
  } catch (error) {
    return { error: error.message, status: 404 }
  }
  const stamps = journeyHandoffs(live, historyOptions).filter(
    (item) => item.stampCommit
  )
  let resolved
  if (latest) {
    const own = stamps.find((item) => item.id === (pageId || live.start))
    resolved = own ? { commit: own.stampCommit, via: 'page' } : null
  } else {
    resolved = resolveHandoffCommit(journeyId, date, pageId, historyOptions)
    if (!resolved) {
      return {
        error: `No page of ${journeyId} was handed over on ${date}`,
        status: 404
      }
    }
  }
  let dir = null
  if (resolved) {
    dir = ensureFrozenCopy(resolved.commit)
    if (!dir) {
      return {
        error: `The copy handed over on ${date} (commit ${resolved.commit.slice(0, 7)}) is not available here`,
        status: 404
      }
    }
  }
  const basePath = basePathFor(journeyId, date)
  let journey
  try {
    journey = loadJourney(journeyId, {
      contentDir: dir ? path.join(dir, 'content') : undefined,
      basePath
    })
  } catch (error) {
    return {
      error: `The copy handed over on ${date} no longer loads: ${error.message}`,
      status: 500
    }
  }
  borrowSampleStates(journey, live)
  Object.assign(journey.routes, live.hookRoutes || {})
  journey.hookRoutes = live.hookRoutes
  const pages = {}
  for (const page of latest ? stamps : journey.pages) {
    const on = latest ? page.on : page.handoff
    if (on) {
      pages[page.id] = { on, onText: longDate(on) }
    }
  }
  const tag = latest ? null : tagFor(journeyId, date)
  const commit = resolved ? resolved.commit : null
  journey.frozen = {
    latest,
    on: latest ? null : date,
    onText: latest ? null : longDate(date),
    commit,
    via: resolved ? resolved.via : null,
    tag,
    tagUrl: tag && repoUrl() ? `${repoUrl()}/tree/${tag}` : null,
    commitUrl: commit && repoUrl() ? `${repoUrl()}/commit/${commit}` : null,
    liveBasePath: live.basePath,
    toolsPath: `/tools/journeys/${journeyId}`,
    pages
  }
  return { journey }
}

module.exports = {
  MOUNT,
  BAKED_ROOT,
  LOCAL_ROOT,
  basePathFor,
  frozenCopyDir,
  extractFrozenCopy,
  ensureFrozenCopy,
  resolveHandoffCommit,
  loadFrozenJourney,
  borrowSampleStates
}
