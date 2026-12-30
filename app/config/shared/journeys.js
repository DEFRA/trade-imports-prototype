// From DEFRA/content-driven-prototype (MIT/OGL, see LICENSES/)
/**
 * Shared journey registry
 *
 * Merges two sources into one list:
 *
 *  1. app/config/shared/journeys.yaml: the hand-coded journeys, with the
 *     family, version, status and copy shown on their homepage cards.
 *  2. content/<id>/journey.yaml: content-driven journeys, discovered
 *     automatically. Their card metadata lives in a `homepage:` block.
 *
 * Both sources are re-read on demand (cheap, mtime-cached), so edits to
 * either YAML show on the homepage without a restart. `JOURNEYS` is the
 * read of the files taken at boot, which is what routing needs.
 *
 * It also owns the homepage's sections: each status has a tag (its text and
 * colour) and a section, and `groupJourneysIntoSections` puts the cards in
 * their sections, with a family's older versions folded under its latest.
 */

const fs = require('fs')
const path = require('path')
const { loadYaml } = require('../../lib/journey-engine/yaml')
const {
  loadJourney,
  getJourneyIds,
  CONTENT_DIR
} = require('../../lib/journey-engine/loader')
const {
  journeyHandoffs,
  journeyUpdatedOn
} = require('../../lib/journey-engine/history')
const { journeySource } = require('../../lib/journey-engine/snapshot-record')
const { longDate } = require('../../lib/journey-engine/dates')
const { journeyScenarios } = require('../../lib/journey-engine/flow')

const REGISTRY_FILE = path.join(__dirname, 'journeys.yaml')

const SECTIONS = [
  {
    id: 'latest-design',
    heading: 'Current design',
    line: 'What the team is designing now, and the copies of the real service that designers are changing. Start here.'
  },
  {
    id: 'build',
    heading: 'Being built',
    line: 'What the developers are building, beside the design it came from.'
  },
  {
    id: 'testing',
    heading: 'In research',
    line: 'Versions made for the rounds of user research that are running now.'
  },
  {
    id: 'experimental',
    heading: 'Ideas being explored',
    line: 'Ideas tried out beside the current design. They may change or be dropped.'
  },
  {
    id: 'earlier',
    heading: 'Earlier work',
    line: 'Versions that have been replaced, or whose research has finished. They are kept so you can see what was tested and how the design has changed.'
  },
  {
    id: 'examples',
    heading: 'Examples for designers',
    line: 'Small journeys that show what the prototype can do. They are not part of any service.'
  }
]

const STATUSES = {
  error: { text: 'Error', colour: 'red', section: 'latest-design' },
  'in-design': {
    text: 'In design',
    colour: 'purple',
    section: 'latest-design'
  },
  'in-progress': {
    text: 'In progress',
    colour: 'blue',
    section: 'latest-design'
  },
  building: {
    text: 'Being built',
    colour: 'turquoise',
    section: 'build'
  },
  'in-production': {
    text: 'In production',
    colour: 'turquoise',
    section: 'build'
  },
  testing: { text: 'Testing', colour: 'yellow', section: 'testing' },
  tested: { text: 'Tested', colour: 'green', section: 'earlier' },
  experimental: {
    text: 'Experimental',
    colour: 'blue',
    section: 'experimental'
  },
  spike: { text: 'Spike', colour: 'purple', section: 'experimental' },
  earlier: { text: 'Earlier work', colour: 'grey', section: 'earlier' },
  example: { text: 'Example', colour: 'grey', section: 'examples' }
}

const DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/

let registryCache = { mtimeMs: null, registry: null }
const mountedIds = new Set()

function readRegistry() {
  const mtimeMs = fs.statSync(REGISTRY_FILE).mtimeMs
  if (registryCache.registry && registryCache.mtimeMs === mtimeMs) {
    return registryCache.registry
  }
  const raw = loadYaml(fs.readFileSync(REGISTRY_FILE, 'utf8')) || {}
  const registry = {
    families: (raw.families || []).map((family) => ({
      id: family.id,
      label: family.label || family.id,
      versioned: family.versioned !== false
    })),
    journeys: raw.journeys || []
  }
  if (registry.families.length === 0) {
    throw new Error(`${REGISTRY_FILE}: needs a non-empty list of families`)
  }
  registryCache = { mtimeMs, registry }
  return registry
}

function getFamilies() {
  return readRegistry().families
}

function familyIds() {
  return getFamilies().map((family) => family.id)
}

/**
 * Fold `changes` into a list of groups: [{ heading?, items: [] }].
 * Plain strings become items of a heading-less group.
 */
function normaliseChanges(raw) {
  if (!Array.isArray(raw)) {
    return []
  }
  const groups = []
  for (const entry of raw) {
    if (entry && typeof entry === 'object' && Array.isArray(entry.items)) {
      groups.push({
        heading: entry.heading,
        items: entry.items.map(String)
      })
    } else if (entry !== undefined && entry !== null) {
      const last = groups[groups.length - 1]
      if (last && !last.heading) {
        last.items.push(String(entry))
      } else {
        groups.push({ heading: undefined, items: [String(entry)] })
      }
    }
  }
  return groups
}

function normaliseEntryPath(entryPath) {
  if (entryPath === undefined || entryPath === null) {
    return '/start'
  }
  const trimmed = String(entryPath).trim()
  if (trimmed === '' || trimmed === '/') {
    return ''
  }
  return trimmed.startsWith('/') ? trimmed : `/${trimmed}`
}

function updatedOnOf(value) {
  const text = value instanceof Date ? value.toISOString() : String(value || '')
  const date = text.slice(0, 10)
  return DATE_PATTERN.test(date) ? date : null
}

/**
 * The homepage card for a raw journey entry from `source`, with its family,
 * version, status and last-updated date normalised. Throws when the entry has
 * no `id`.
 */
function normaliseEntry(raw, source, extra = {}) {
  const id = raw.id
  if (!id) {
    throw new Error(`journeys.yaml: every journey needs an 'id'`)
  }
  const family = familyIds().includes(raw.family) ? raw.family : 'other'
  if (raw.family && family !== raw.family) {
    console.warn(
      `⚠ journey '${id}': unknown family '${raw.family}', showing under 'other'`
    )
  }
  const version = Number.isFinite(Number(raw.version)) ? Number(raw.version) : 0
  const status = Object.hasOwn(STATUSES, raw.status)
    ? raw.status
    : 'in-progress'
  const updatedOn = updatedOnOf(extra.updatedOn || raw.lastUpdated)
  const basePath = extra.basePath || `/${id}`
  const entryPath = normaliseEntryPath(
    extra.entryPath !== undefined ? extra.entryPath : raw.entryPath
  )

  return {
    id,
    source,
    family,
    version,
    versionLabel: raw.versionLabel || (version ? `V${version}` : ''),
    order: typeof raw.order === 'number' ? raw.order : null,
    variant: raw.variant,
    status,
    lastUpdated: updatedOn ? longDate(updatedOn) : null,
    name: raw.name || id,
    title: raw.title || raw.name || id,
    description: raw.description || '',
    changesTitle: raw.changesTitle || 'Design changes',
    changes: normaliseChanges(raw.changes),
    basePath,
    entryPath,
    entryUrl: `${basePath}${entryPath}` || '/',
    hasStartPage: entryPath === '/start',
    toolsUrl: extra.toolsUrl,
    handoff: extra.handoff || null,
    snapshotSource: extra.snapshotSource || null,
    scenarioCount: extra.scenarioCount || 0,
    mount: raw.mount !== false,
    error: extra.error
  }
}

function legacyJourneys() {
  return readRegistry().journeys.map((entry) => normaliseEntry(entry, 'legacy'))
}

function contentJourney(id) {
  try {
    const journey = loadJourney(id)
    const homepage = journey.homepage || {}
    const handoffs = journeyHandoffs(journey)
    return normaliseEntry(
      { ...homepage, id, name: homepage.name || journey.name },
      'content',
      {
        basePath: journey.basePath,
        entryPath: homepage.entryPath ?? `/${journey.start}`,
        toolsUrl: `/tools/journeys/${id}`,
        updatedOn: journeyUpdatedOn(id),
        snapshotSource: journeySource(id),
        scenarioCount: journeyScenarios(journey).reduce(
          (count, page) => count + page.samples.length + page.copies.length,
          0
        ),
        handoff: handoffs.length
          ? {
              count: handoffs.length,
              changed: handoffs.filter((page) => page.changed).length,
              latestHandoffUrl: handoffs.some((page) => page.frozenUrl)
                ? `/handoffs/${id}/latest?preview=1`
                : null
            }
          : null
      }
    )
  } catch (error) {
    let homepage = {}
    try {
      const file = path.join(CONTENT_DIR, id, 'journey.yaml')
      homepage = (loadYaml(fs.readFileSync(file, 'utf8')) || {}).homepage || {}
    } catch (ignored) {
      homepage = {}
    }
    const card = normaliseEntry({ ...homepage, id }, 'content', {
      toolsUrl: `/tools/journeys/${id}`,
      error: error.message
    })
    card.status = 'error'
    card.hasStartPage = false
    card.mount = false
    return card
  }
}

function contentJourneys() {
  return getJourneyIds().map(contentJourney)
}

/**
 * Every journey, legacy first then content. A registry entry wins over a
 * content journey with the same id.
 */
function getJourneys() {
  const journeys = legacyJourneys()
  const seen = new Set(journeys.map((journey) => journey.id))
  const addUnlessRegistered = (candidates, origin) => {
    for (const journey of candidates) {
      if (seen.has(journey.id)) {
        console.warn(
          `⚠ journey '${journey.id}' is in journeys.yaml and ${origin}; the registry entry wins`
        )
        continue
      }
      seen.add(journey.id)
      journeys.push(journey)
    }
  }
  addUnlessRegistered(contentJourneys(), 'content/')
  return journeys
}

function withTag(card) {
  const { text, colour } = STATUSES[card.status]
  return { ...card, tag: { text, colour } }
}

/**
 * The cards a family shows: one for each journey of an unversioned family,
 * and for a versioned family its highest version, with the older versions in
 * `previous`, newest first.
 */
function cardsOfFamily(family, journeys) {
  const members = journeys.filter((journey) => journey.family === family.id)
  if (!family.versioned) {
    return members.map((journey) => ({ ...journey, previous: [] }))
  }
  const [latest, ...previous] = [...members].sort(
    (a, b) => b.version - a.version
  )
  return latest ? [{ ...latest, previous }] : []
}

function sortByOrder(cards) {
  const orderOf = (card) => card.order ?? Number.POSITIVE_INFINITY
  return [...cards].sort((a, b) => orderOf(a) - orderOf(b))
}

/**
 * Journey cards grouped into the homepage's sections, in the sections'
 * order. A card sits in its status's section, with an error card first, then
 * the cards with an `order`, lowest first, then the rest in family order. A
 * section with no card is left out.
 */
function groupJourneysIntoSections(journeys, families = getFamilies()) {
  const cards = sortByOrder(
    families.flatMap((family) => cardsOfFamily(family, journeys))
  ).map((card) => ({
    ...withTag(card),
    previous: card.previous.map(withTag)
  }))
  return SECTIONS.map((section) => {
    const inSection = cards.filter(
      (card) => STATUSES[card.status].section === section.id
    )
    return {
      ...section,
      cards: [
        ...inSection.filter((card) => card.status === 'error'),
        ...inSection.filter((card) => card.status !== 'error')
      ]
    }
  }).filter((section) => section.cards.length > 0)
}

/**
 * The homepage's sections, with each card flagged as mounted or not
 */
function homepageSections() {
  const flagMounted = (card) => ({ ...card, mounted: isMounted(card.id) })
  return groupJourneysIntoSections(getJourneys()).map((section) => ({
    ...section,
    cards: section.cards.map((card) => ({
      ...flagMounted(card),
      previous: card.previous.map(flagMounted)
    }))
  }))
}

/**
 * Record which journeys app/routes.js actually mounted at boot, so the
 * homepage can flag a content journey added since then.
 */
function setMountedIds(ids) {
  mountedIds.clear()
  for (const id of ids) {
    mountedIds.add(id)
  }
}

function isMounted(id) {
  return mountedIds.size === 0 || mountedIds.has(id)
}

/**
 * Get all journeys that have a start page
 */
function getJourneysWithStartPage() {
  return getJourneys()
    .filter((journey) => journey.hasStartPage && !journey.error)
    .map((journey) => ({
      name: journey.name,
      path: `${journey.basePath}/start`
    }))
}

/**
 * Get all journey base paths
 */
function getAllJourneyPaths() {
  return getJourneys().map((journey) => journey.basePath)
}

/**
 * Get journey by base path
 */
function getJourneyByPath(basePath) {
  return getJourneys().find((journey) => journey.basePath === basePath)
}

const JOURNEYS = getJourneys()

module.exports = {
  JOURNEYS,
  getJourneys,
  getFamilies,
  SECTIONS,
  STATUSES,
  groupJourneysIntoSections,
  normaliseEntry,
  homepageSections,
  setMountedIds,
  isMounted,
  getJourneysWithStartPage,
  getAllJourneyPaths,
  getJourneyByPath
}
