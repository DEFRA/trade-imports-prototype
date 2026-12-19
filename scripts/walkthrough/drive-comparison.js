const { goTo } = require('./steps')
const { walkOnward } = require('./walk-onward')

const walkSide = async (walk, { start, end, answers }) => {
  await goTo(walk, start)
  await walkOnward(walk, {
    answersFor: () => answers,
    stopAt: (url) => end !== undefined && url.pathname === end
  })
}

module.exports = { walkSide }
