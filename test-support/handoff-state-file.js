const fs = require('fs')
const path = require('path')
const { makeTempDir } = require('./content-folder')

function writeHandoffStateFolder(journeyId, pages) {
  const stateDir = makeTempDir('handoff-state')
  fs.writeFileSync(
    path.join(stateDir, `${journeyId}.json`),
    JSON.stringify({ journey: journeyId, pages })
  )
  return stateDir
}

module.exports = { writeHandoffStateFolder }
