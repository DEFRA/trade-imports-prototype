// From DEFRA/content-driven-prototype and DEFRA/nrf-prototypes (MIT/OGL, see LICENSES/)

const fs = require('fs')
const path = require('path')
const { CONTENT_DIR, loadableJourneys } = require('./loader')
const { journeyHandoffs, refreshHistory } = require('./history')

const RELOAD_FILE = path.join(
  __dirname,
  '../../../.tmp/public/journey-engine-reload.txt'
)
const DEBOUNCE_MS = 150
const SKIP_MS = 1000

let started = false
const skipped = new Map()

function skipReload(file) {
  skipped.set(path.normalize(file), Date.now() + SKIP_MS)
}

function isSkipped(filename) {
  const until = filename && skipped.get(path.normalize(filename))
  return Boolean(until) && Date.now() < until
}

function isDevelopment() {
  const env = (process.env.NODE_ENV || 'development').toLowerCase()
  return env === 'development'
}

function handoffTags() {
  return loadableJourneys()
    .flatMap((journey) =>
      journeyHandoffs(journey).map((item) =>
        [
          journey.id,
          item.id,
          item.changed,
          item.uncommitted,
          item.stampCommit,
          item.lastChangedOn
        ].join(' ')
      )
    )
    .sort()
    .join('\n')
}

function pokeBrowserSync(changed) {
  try {
    fs.mkdirSync(path.dirname(RELOAD_FILE), { recursive: true })
    fs.writeFileSync(RELOAD_FILE, String(Date.now()))
    console.log(`content/ changed (${changed}), reloading browser`)
  } catch (error) {
    console.warn(`journey engine: could not trigger reload (${error.message})`)
  }
}

function watchContent() {
  if (started || !isDevelopment() || !fs.existsSync(CONTENT_DIR)) {
    return false
  }
  started = true

  let timer = null
  let lastChanged = ''
  try {
    const watcher = fs.watch(
      CONTENT_DIR,
      { recursive: true },
      (eventType, filename) => {
        if (isSkipped(filename)) {
          return
        }
        lastChanged = filename || eventType
        clearTimeout(timer)
        timer = setTimeout(() => {
          const changed = lastChanged
          const before = handoffTags()
          pokeBrowserSync(changed)
          refreshHistory().then(() => {
            if (handoffTags() !== before) {
              pokeBrowserSync(`${changed}, handoff tags`)
            }
          })
        }, DEBOUNCE_MS)
      }
    )
    watcher.on('error', (error) => {
      console.warn(`journey engine: content watcher stopped (${error.message})`)
    })
  } catch (error) {
    console.warn(
      `journey engine: could not watch content/ (${error.message}); refresh by hand`
    )
    return false
  }
  refreshHistory()
  return true
}

module.exports = { watchContent, skipReload, RELOAD_FILE }
