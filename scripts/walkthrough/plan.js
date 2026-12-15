const fs = require('fs')
const path = require('path')
const {
  getJourneys,
  groupJourneysIntoSections
} = require('../../app/config/shared/journeys')
const {
  loadFrozenJourney,
  loadJourney,
  journeyScenarios
} = require('../../app/lib/journey-engine')
const { listOverlays } = require('../../app/lib/real-journeys/manifest')
const {
  readRegistry,
  smokeOf
} = require('../../app/lib/real-journeys/registry')
const {
  exampleNotificationFileOf,
  readRecord,
  DATA_ROOT
} = require('../sync-real-data/sync')

const HEROKU_RECORD = path.join(__dirname, '..', '..', 'heroku.json')
const HEROKU_JOURNEY_ID = 'heroku'
const STANDARD_STORY_NAME = 'Standard walk through'

const slugOf = (text) =>
  String(text)
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')

const withUniqueSlugs = (stories) => {
  const seen = new Map()
  return stories.map((story) => {
    const slug = slugOf(story.name) || 'story'
    const count = seen.get(slug) ?? 0
    seen.set(slug, count + 1)
    return { ...story, slug: count === 0 ? slug : `${slug}-${count + 1}` }
  })
}

const unreadable = (name, reason) => ({ kind: 'unreadable', name, reason })

const withFeatured = (journey) => {
  const firstFullWalk = journey.stories.find(
    (story) => story.kind !== 'preview' && story.kind !== 'unreadable'
  )
  return {
    ...journey,
    stories: journey.stories.map((story) =>
      story === firstFullWalk
        ? { ...story, featured: true, headline: journey.title }
        : story
    )
  }
}

const contentStories = (journey) => {
  if (journey.unreadable) {
    return [unreadable(STANDARD_STORY_NAME, journey.unreadable)]
  }
  return [
    {
      kind: 'standard',
      name: STANDARD_STORY_NAME,
      start: journey.startAddress
    },
    ...journey.scenarios.flatMap((page) => [
      ...page.samples.map((sample) => ({
        kind: sample.live ? 'sample' : 'preview',
        name: `${page.title}: ${sample.label}`,
        start: sample.address
      })),
      ...page.copies.map((copy) => ({
        kind: 'copy',
        name: `${page.title}: ${copy.label}`,
        start: copy.shareAddress
      }))
    ])
  ]
}

const herokuJourney = (heroku) => ({
  id: HEROKU_JOURNEY_ID,
  title: 'Heroku prototype, latest version',
  stories: [
    heroku.unreadable
      ? unreadable(
          'Latest version from its demo start route',
          heroku.unreadable
        )
      : {
          kind: 'heroku',
          name: 'Latest version from its demo start route',
          version: heroku.version,
          startPath: heroku.startPath,
          basePath: heroku.basePath,
          start: `${heroku.basePath}/${heroku.startPath}`
        }
  ]
})

const baseStories = (overlay) => {
  if (overlay.unreadable) {
    return [unreadable('Example notification', overlay.unreadable)]
  }
  return [
    ...overlay.scenarios.map((scenario) => ({
      kind: 'base',
      name: scenario.name,
      overlayId: overlay.id,
      setId: overlay.set,
      scenario,
      pins: { overlay: overlay.pin, example: overlay.exampleCommit }
    })),
    ...(overlay.smokeFile
      ? [
          {
            kind: 'smoke',
            name: 'The real journey smoke',
            overlayId: overlay.id,
            setId: overlay.set,
            specFile: overlay.smokeFile
          }
        ]
      : [])
  ]
}

const wanted = (only, id) => only.length === 0 || only.includes(id)

const buildPlan = ({ journeys, heroku, overlays, only = [] }) =>
  [
    ...journeys.map((journey) => ({
      id: journey.id,
      title: journey.title,
      stories: contentStories(journey)
    })),
    ...(heroku ? [herokuJourney(heroku)] : []),
    ...overlays.map((overlay) => ({
      id: overlay.id,
      title: overlay.title,
      stories: baseStories(overlay)
    }))
  ]
    .filter((journey) => wanted(only, journey.id))
    .map((journey) =>
      withFeatured({ ...journey, stories: withUniqueSlugs(journey.stories) })
    )

const HANDOFF_STORY_NAME = 'As handed over'

const handoffStory = ({ date, frozen }) =>
  frozen.error
    ? unreadable(HANDOFF_STORY_NAME, frozen.error)
    : {
        kind: 'handoff',
        date,
        name: HANDOFF_STORY_NAME,
        start: `${frozen.journey.basePath}/${frozen.journey.start}`
      }

const buildHandoffPlan = ({ journeyId, date, frozen }) => [
  withFeatured({
    id: journeyId,
    title: frozen.journey?.name ?? journeyId,
    stories: withUniqueSlugs([handoffStory({ date, frozen })])
  })
]

const readHandoffPlan = ({ journeyId, date }) =>
  buildHandoffPlan({
    journeyId,
    date,
    frozen: loadFrozenJourney(journeyId, date)
  })

const unknownJourneys = (plan, only) =>
  only.filter((id) => !plan.some((journey) => journey.id === id))

const scenariosOfExample = (example) => {
  if (example.values) {
    return [
      { name: 'The example notification', answers: example.values, steps: [] }
    ]
  }
  return Object.entries(example).map(([key, scenario]) => ({
    name: scenario.useCase ?? key,
    answers: Object.assign({}, ...scenario.steps.map((step) => step.fields)),
    steps: scenario.steps
  }))
}

const readContentJourney = (card) => {
  if (card.error) {
    return { id: card.id, title: card.title, unreadable: card.error }
  }
  try {
    const journey = loadJourney(card.id)
    return {
      id: card.id,
      title: card.title,
      startAddress: `${journey.basePath}/${journey.start}`,
      scenarios: journeyScenarios(journey)
    }
  } catch (error) {
    return { id: card.id, title: card.title, unreadable: error.message }
  }
}

const readContentJourneys = () =>
  groupJourneysIntoSections(getJourneys())
    .flatMap((section) => section.cards)
    .flatMap((card) => [card, ...card.previous])
    .filter((card) => card.source === 'content')
    .map(readContentJourney)

const readHeroku = () => {
  try {
    const record = JSON.parse(fs.readFileSync(HEROKU_RECORD, 'utf8'))
    const version = record.versions.find(
      (candidate) => candidate.viewFolder === record.latest
    )
    const startPath = record.demoStartPaths?.[record.latest]
    if (!version) {
      return { unreadable: `heroku.json lists no version ${record.latest}` }
    }
    if (!startPath) {
      return {
        unreadable: `heroku.json demoStartPaths has no start path for ${record.latest}. Add one in heroku.json.`
      }
    }
    return { version: record.latest, basePath: version.basePath, startPath }
  } catch (error) {
    return { unreadable: `heroku.json could not be read: ${error.message}` }
  }
}

const readOverlay = (registry, overlay) => {
  const title = overlay.id
  if (overlay.error) {
    return { id: overlay.id, title, unreadable: overlay.error }
  }
  const file = exampleNotificationFileOf({
    registry,
    frontendKey: overlay.frontend,
    setId: overlay.set
  })
  if (!file) {
    return {
      id: overlay.id,
      title,
      unreadable: `${overlay.set} has no example notification: its record in app/data names none and the registry keeps none.`
    }
  }
  try {
    return {
      id: overlay.id,
      title,
      set: overlay.set,
      pin: overlay.pin,
      exampleCommit: readRecord(DATA_ROOT, overlay.frontend)?.sets?.[
        overlay.set
      ]?.commit,
      scenarios: scenariosOfExample(JSON.parse(fs.readFileSync(file, 'utf8'))),
      smokeFile: smokeOf(registry, overlay.frontend, overlay.set)
    }
  } catch (error) {
    return {
      id: overlay.id,
      title,
      unreadable: `${overlay.set}'s example notification could not be read: ${error.message}`
    }
  }
}

const readOverlays = () => {
  const registry = readRegistry()
  return listOverlays(registry).map((overlay) => readOverlay(registry, overlay))
}

const readPlan = ({ only = [] } = {}) =>
  buildPlan({
    journeys: readContentJourneys(),
    heroku: readHeroku(),
    overlays: readOverlays(),
    only
  })

const onlyFromEnv = (value) =>
  (value ?? '')
    .split(',')
    .map((item) => item.trim())
    .filter((item) => item !== '')

module.exports = {
  HEROKU_JOURNEY_ID,
  buildPlan,
  buildHandoffPlan,
  readHandoffPlan,
  unknownJourneys,
  scenariosOfExample,
  readContentJourneys,
  readPlan,
  onlyFromEnv,
  slugOf
}
