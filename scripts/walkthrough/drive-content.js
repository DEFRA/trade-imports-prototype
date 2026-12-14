const { previewData } = require('../../app/lib/journey-engine')
const { goTo, pageStep } = require('./steps')
const { walkOnward } = require('./walk-onward')

const answersOf = (journey, pathname) => {
  const page = journey.pages.find((candidate) => candidate.path === pathname)
  if (!page) {
    return {}
  }
  const answers = previewData(journey, page)
  return page.field && page.sessionKey in answers
    ? { ...answers, [page.field]: answers[page.sessionKey] }
    : answers
}

const walkContentStory = async (walk, story, journey) => {
  await goTo(walk, story.start)
  if (story.kind === 'preview') {
    await pageStep(walk, { role: 'final' })
    return
  }
  await walkOnward(walk, {
    answersFor: (url) => answersOf(journey, url.pathname)
  })
}

module.exports = { walkContentStory }
