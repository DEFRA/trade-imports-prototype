const {
  loadFrozenJourney,
  loadJourney
} = require('../../app/lib/journey-engine')
const { annotate, failUnreadable, runWalk } = require('./steps')
const { walkContentStory } = require('./drive-content')
const { walkHeroku } = require('./drive-heroku')

const annotateStory = (walk, journey, story) => {
  annotate(walk, 'Journey', journey.id)
  annotate(walk, 'Slug', story.slug)
  annotate(walk, 'Kind', story.kind)
  if (story.featured) {
    annotate(walk, 'Featured', 'yes')
    annotate(walk, 'Headline', story.headline)
  }
}

const walkStory = async (walk, journey, story) => {
  annotateStory(walk, journey, story)
  await runWalk(walk, async () => {
    if (story.kind === 'unreadable') {
      failUnreadable(walk, story.reason)
    } else if (story.kind === 'handoff') {
      await walkContentStory(
        walk,
        story,
        loadFrozenJourney(journey.id, story.date).journey
      )
    } else if (story.kind === 'heroku') {
      await walkHeroku(walk, story)
    } else {
      await walkContentStory(walk, story, loadJourney(journey.id))
    }
  })
}

module.exports = { walkStory }
