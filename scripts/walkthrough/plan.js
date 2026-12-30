const {
  getJourneys,
  groupJourneysIntoSections
} = require('../../app/config/shared/journeys')
const {
  loadFrozenJourney,
  loadJourney,
  journeyScenarios
} = require('../../app/lib/journey-engine')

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

const wanted = (only, id) => only.length === 0 || only.includes(id)

const buildPlan = ({ journeys, only = [] }) =>
  journeys
    .filter((journey) => wanted(only, journey.id))
    .map((journey) =>
      withFeatured({
        id: journey.id,
        title: journey.title,
        stories: withUniqueSlugs(contentStories(journey))
      })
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

const readPlan = ({ only = [] } = {}) =>
  buildPlan({ journeys: readContentJourneys(), only })

const onlyFromEnv = (value) =>
  (value ?? '')
    .split(',')
    .map((item) => item.trim())
    .filter((item) => item !== '')

module.exports = {
  buildPlan,
  buildHandoffPlan,
  readHandoffPlan,
  unknownJourneys,
  readContentJourneys,
  readPlan,
  onlyFromEnv,
  slugOf
}
