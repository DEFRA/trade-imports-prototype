// From DEFRA/content-driven-prototype and DEFRA/nrf-prototypes (MIT/OGL, see LICENSES/)

const fs = require('fs')
const path = require('path')
const {
  REPO_ROOT,
  git,
  hasGit,
  isHandoffDate,
  findEntry,
  refreshHistory
} = require('./history')
const { skipReload } = require('./watch')

const CACHE_MS = 2 * 1000
const committedCache = new Map()

function yamlPath(journeyId) {
  return path.join('content', journeyId, 'journey.yaml')
}

function canMarkHandoffs() {
  const env = (process.env.NODE_ENV || 'development').toLowerCase()
  return env !== 'production' && hasGit()
}

const pad = (n) => String(n).padStart(2, '0')

function today(now = new Date()) {
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`
}

function againNote(now = new Date()) {
  return `handed over again at ${pad(now.getHours())}:${pad(now.getMinutes())}`
}

function readHandoffLine(text, pageId) {
  const lines = text.split('\n')
  const entry = findEntry(lines, pageId)
  if (!entry || entry.handoffAt === -1) {
    return { on: null, note: null }
  }
  const match = lines[entry.handoffAt].match(
    /handoff:\s*['"]?(\d{4}-\d{2}-\d{2})?['"]?\s*(?:#\s*(.*?)\s*)?$/
  )
  return {
    on: (match && match[1]) || null,
    note: (match && match[2]) || null
  }
}

function readHandoff(text, pageId) {
  return readHandoffLine(text, pageId).on
}

function writeHandoff(text, pageId, on, note = null) {
  if (on !== null && !isHandoffDate(on)) {
    throw new Error(`'${on}' is not a date written YYYY-MM-DD`)
  }
  const lines = text.split('\n')
  const entry = findEntry(lines, pageId)
  if (!entry) {
    throw new Error(`journey.yaml has no page '${pageId}'`)
  }
  const comment = note ? ` # ${note}` : ''
  const line = `${' '.repeat(entry.keyColumn)}handoff: ${on}${comment}`
  if (entry.handoffAt !== -1) {
    lines.splice(entry.handoffAt, 1, ...(on === null ? [] : [line]))
  } else if (on !== null) {
    lines.splice(entry.end, 0, line)
  }
  return lines.join('\n')
}

function setHandoff(journeyId, pageId, on, note = null) {
  const file = path.join(REPO_ROOT, yamlPath(journeyId))
  const text = fs.readFileSync(file, 'utf8')
  const next = writeHandoff(text, pageId, on, note)
  if (next !== text) {
    skipReload(path.join(journeyId, 'journey.yaml'))
    fs.writeFileSync(file, next)
  }
  committedCache.delete(journeyId)
  return refreshHistory()
}

function committedText(journeyId) {
  const cached = committedCache.get(journeyId)
  if (cached && Date.now() - cached.at < CACHE_MS) {
    return cached.text
  }
  const text =
    git(['show', `HEAD:${yamlPath(journeyId).split(path.sep).join('/')}`]) || ''
  committedCache.set(journeyId, { at: Date.now(), text })
  return text
}

function committedHandoff(journeyId, pageId) {
  return readHandoffLine(committedText(journeyId), pageId)
}

function currentHandoff(journeyId, pageId) {
  const file = path.join(REPO_ROOT, yamlPath(journeyId))
  return readHandoffLine(fs.readFileSync(file, 'utf8'), pageId)
}

function handoffMark(journey, page) {
  if (!canMarkHandoffs()) {
    return null
  }
  const on = isHandoffDate(page.handoff) ? page.handoff : null
  const committed = committedHandoff(journey.id, page.id)
  const pending =
    on !== committed.on ||
    (on !== null && currentHandoff(journey.id, page.id).note !== committed.note)
  return {
    url: `/tools/journeys/${journey.id}/pages/${page.id}/handoff`,
    on,
    committedOn: committed.on,
    pending,
    again: pending && on !== null && on === committed.on,
    today: today()
  }
}

module.exports = {
  canMarkHandoffs,
  today,
  againNote,
  findEntry,
  readHandoffLine,
  readHandoff,
  writeHandoff,
  setHandoff,
  committedHandoff,
  handoffMark
}
