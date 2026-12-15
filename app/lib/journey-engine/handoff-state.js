const fs = require('fs')
const path = require('path')

const STATE_DIR = path.join(__dirname, '../../data/handoff-state')

function readHandoffState(journeyId, { stateDir = STATE_DIR } = {}) {
  const file = path.join(stateDir, `${journeyId}.json`)
  let text
  try {
    text = fs.readFileSync(file, 'utf8')
  } catch (err) {
    if (err.code !== 'ENOENT') {
      console.warn('Could not read handoff state %s', file, err)
    }
    return { pages: {} }
  }
  try {
    const state = JSON.parse(text)
    return { ...state, pages: state.pages ?? {} }
  } catch (err) {
    console.warn('Could not read handoff state %s', file, err)
    return { pages: {} }
  }
}

function withHandoffState(handoffs, journeyId, options) {
  const { pages } = readHandoffState(journeyId, options)
  return handoffs.map((handoff) => ({
    ...handoff,
    state: pages[handoff.id] ?? null
  }))
}

module.exports = { readHandoffState, withHandoffState }
