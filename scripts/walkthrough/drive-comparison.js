const { goTo, pageStep, press } = require('./steps')
const { walkOnward } = require('./walk-onward')

const actWithoutCapture = async (walk, { action = async () => {} }) => {
  await action()
}

const walkSetUp = async (walk, { start, end, answers }) => {
  await goTo(walk, start)
  await walkOnward(walk, {
    answersFor: () => answers,
    stopAt: (url) => url.pathname === end,
    step: actWithoutCapture
  })
}

const followLink = async (walk, text) => {
  const link = walk.page.locator('#main-content a', { hasText: text }).first()
  await pageStep(walk, { action: () => press(walk, link) })
}

const walkSide = async (
  walk,
  { setUp, start, follow, pressButtonText, end, answers }
) => {
  if (setUp) {
    await walkSetUp(walk, setUp)
  }
  await goTo(walk, start)
  for (const text of [follow ?? []].flat()) {
    await followLink(walk, text)
  }
  await walkOnward(walk, {
    answersFor: () => answers,
    stopAt: (url) => end !== undefined && url.pathname === end,
    pressButtonText
  })
}

module.exports = { walkSide }
