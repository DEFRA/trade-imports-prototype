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

const {
  readConversionRecord
} = require('../../app/lib/heroku/conversion-check')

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

const wanted = (only, id) => only.length === 0 || only.includes(id)

const buildPlan = ({ journeys, heroku, only = [] }) =>
  [
    ...journeys.map((journey) => ({
      id: journey.id,
      title: journey.title,
      stories: contentStories(journey)
    })),
    ...(heroku ? [herokuJourney(heroku)] : [])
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

const pathsOfSide = (walk, side) => ({
  start: walk[`${side}Start`],
  end: walk[`${side}End`]
})

const setUpOfSide = (setUp, side) =>
  setUp && { ...pathsOfSide(setUp, side), answers: setUp.answers ?? {} }

const comparisonSide = (walk, side) => ({
  ...pathsOfSide(walk, side),
  setUp: setUpOfSide(walk.setUp, side),
  follow: walk.follow,
  pressButtonText: walk.press
})

const comparisonStoriesOf = (walk) => {
  const postcodeField = walk.postcodeField ?? 'postcode'
  return (walk.postcodes?.length ? walk.postcodes : [null]).map((postcode) => ({
    kind: 'comparison',
    name: postcode ? `${walk.name}, postcode ${postcode}` : walk.name,
    walk: walk.name,
    postcode,
    lifted: comparisonSide(walk, 'lifted'),
    converted: comparisonSide(walk, 'converted'),
    answers: postcode
      ? { ...walk.answers, [postcodeField]: postcode }
      : (walk.answers ?? {})
  }))
}

const buildComparisonPlan = (pairs) =>
  pairs.map((pair) => ({
    id: pair.id,
    title: pair.title ?? pair.id,
    stories: withUniqueSlugs(pair.walks.flatMap(comparisonStoriesOf))
  }))

const pairsToCompare = (pairs, pairId) =>
  pairId ? pairs.filter((pair) => pair.id === pairId) : pairs

const readComparisonPlan = ({ pairId = null } = {}) =>
  buildComparisonPlan(pairsToCompare(readConversionRecord().pairs, pairId))

const unknownJourneys = (plan, only) =>
  only.filter((id) => !plan.some((journey) => journey.id === id))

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

const readPlan = ({ only = [] } = {}) =>
  buildPlan({
    journeys: readContentJourneys(),
    heroku: readHeroku(),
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
  buildComparisonPlan,
  pairsToCompare,
  readComparisonPlan,
  unknownJourneys,
  readContentJourneys,
  readPlan,
  onlyFromEnv,
  slugOf
}
