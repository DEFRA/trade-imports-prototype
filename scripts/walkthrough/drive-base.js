const { ownPagesOf } = require('../../app/lib/real-journeys/overlay-pages')
const { WalkFailure, annotate, goTo, pageStep } = require('./steps')
const { walkOnward } = require('./walk-onward')

const SMOKE_PASSED = /\d+ passed/
const SMOKE_FAILED = /\d+ failed/

const stepAnswersOf = (scenario) =>
  Object.fromEntries(
    scenario.steps.map((step) => [step.slug, step.fields ?? {}])
  )

const answersForScenario = (scenario, url) => {
  const slug = url.pathname.split('/').at(-1)
  return { ...scenario.answers, ...stepAnswersOf(scenario)[slug] }
}

const sampleAnswersOf = ({ preview = {} }) => {
  const isStructured = ['data', 'variants', 'label', 'description'].some(
    (key) => key in preview
  )
  return isStructured ? (preview.data ?? {}) : preview
}

const trackAddedPages = (walk, addedPages) => {
  const reached = new Set()
  const addedPageAt = (url) =>
    addedPages.find(({ id }) => url.pathname.endsWith(`/${id}`))
  return {
    sampleAnswersAt: (url) => {
      const added = addedPageAt(url)
      return added ? sampleAnswersOf(added.page) : undefined
    },
    noteArrival: (url) => {
      const added = addedPageAt(url)
      if (added && !reached.has(added.id)) {
        reached.add(added.id)
        annotate(walk, 'Reached added page', added.id)
      }
    },
    noteAddedPagesNotReached: () => {
      for (const { id } of addedPages) {
        if (!reached.has(id)) {
          annotate(walk, 'Added page not reached', id)
        }
      }
    }
  }
}

const walkBaseStory = async (walk, story, { notificationPath, overlay }) => {
  const added = trackAddedPages(walk, ownPagesOf(overlay).added)
  await goTo(walk, notificationPath)
  await walkOnward(walk, {
    answersFor: (url) =>
      added.sampleAnswersAt(url) ?? answersForScenario(story.scenario, url),
    onArrive: added.noteArrival
  })
  added.noteAddedPagesNotReached()
}

const walkSmokeStory = async (walk, run) => {
  const passed = SMOKE_PASSED.exec(run.output)?.[0]
  annotate(
    walk,
    'Noted',
    `The real journey smoke exited ${run.status}${passed ? ` with ${passed}` : ''}`
  )
  await pageStep(walk, { role: 'final' })
  if (
    run.status !== 0 ||
    !SMOKE_PASSED.test(run.output) ||
    SMOKE_FAILED.test(run.output)
  ) {
    throw new WalkFailure(
      'refused',
      `the real journey smoke exited ${run.status}`
    )
  }
}

module.exports = { walkBaseStory, walkSmokeStory, answersForScenario }
