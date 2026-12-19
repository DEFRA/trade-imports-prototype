const {
  loadFrozenJourney,
  loadJourney
} = require('../../app/lib/journey-engine')
const { SIDES, annotate, failUnreadable, runWalk } = require('./steps')
const { walkContentStory } = require('./drive-content')
const { walkHeroku } = require('./drive-heroku')
const { walkSide } = require('./drive-comparison')

const annotateStory = (annotation, journey, story) => {
  annotate(annotation, 'Journey', journey.id)
  annotate(annotation, 'Slug', story.slug)
  annotate(annotation, 'Kind', story.kind)
  if (story.featured) {
    annotate(annotation, 'Featured', 'yes')
    annotate(annotation, 'Headline', story.headline)
  }
}

const walkStory = async (walk, journey, story) => {
  annotateStory({ testInfo: walk.testInfo, side: walk.side }, journey, story)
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

const annotateComparison = (testInfo, journey, story) => {
  annotateStory({ testInfo }, journey, story)
  annotate({ testInfo }, 'Walk', story.walk)
  annotate({ testInfo }, 'Postcode', story.postcode ?? '')
}

const walkComparison = async ({ walks, journey, story }) => {
  annotateComparison(walks.lifted.testInfo, journey, story)
  const failures = []
  for (const side of SIDES) {
    try {
      await runWalk(walks[side], () =>
        walkSide(walks[side], { ...story[side], answers: story.answers })
      )
    } catch (error) {
      failures.push(error)
    }
  }
  if (failures.length > 0) {
    throw failures[0]
  }
}

module.exports = { walkStory, walkComparison }
