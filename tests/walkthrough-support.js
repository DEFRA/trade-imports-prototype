const { createPace } = require('../scripts/walkthrough/human-pace')
const { PACES } = require('../scripts/walkthrough/pace')
const { createWalk } = require('../scripts/walkthrough/steps')

const createFastWalk = ({ page, testInfo }) =>
  createWalk({ page, testInfo, pace: createPace(page, PACES.fast) })

module.exports = { createFastWalk }
