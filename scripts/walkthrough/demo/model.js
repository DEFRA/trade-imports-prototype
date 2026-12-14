const { cappedSentence, failedSentence } = require('../verdict')

const OUTCOME_LABELS = Object.freeze({
  walked: 'Walked',
  capped: 'Walked, stopped at the page cap',
  failed: 'Failed',
  skipped: 'Skipped'
})

const outcomeNoteOf = (story) => {
  if (story.outcome === 'failed') {
    return failedSentence(story)
  }
  return story.outcome === 'capped' ? cappedSentence(story) : null
}

const storyView = (story, media) => ({
  name: story.name,
  slug: story.slug,
  outcome: story.outcome,
  outcomeLabel: OUTCOME_LABELS[story.outcome] ?? story.outcome,
  outcomeNote: outcomeNoteOf(story),
  featured: story.featured,
  notes: [...story.notes, ...story.answeredByDefault],
  pins: story.pins,
  video: media?.video ?? null,
  pictures: media?.pictures ?? []
})

const journeyView = (journey, mediaOf) => {
  const stories = journey.stories.map((story) =>
    storyView(story, mediaOf(journey.id, story.slug))
  )
  return {
    id: journey.id,
    title: journey.title,
    walkedCount: stories.filter(({ outcome }) =>
      ['walked', 'capped'].includes(outcome)
    ).length,
    storyCount: stories.length,
    featuredStory: stories.find(({ featured }) => featured) ?? null,
    stories
  }
}

const buildDemoModel = ({ verdict, commit, builtOn, mediaOf }) => ({
  commit: commit.slice(0, 7),
  builtOn,
  journeys: verdict.journeys.map((journey) => journeyView(journey, mediaOf))
})

module.exports = { buildDemoModel }
