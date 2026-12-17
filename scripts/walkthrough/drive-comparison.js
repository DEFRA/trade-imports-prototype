const { goTo } = require('./steps')
const { walkOnward } = require('./walk-onward')

const walkSide = async (walk, { start, answers }) => {
  await goTo(walk, start)
  await walkOnward(walk, { answersFor: () => answers })
}

module.exports = { walkSide }
