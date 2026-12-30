const fs = require('node:fs')
const path = require('node:path')
const { loadYaml } = require('../journey-engine/yaml')

const { CONTENT_DIR } = require('../journey-engine/loader')

function readCannedYaml({ journeyId, pageId, fileName }) {
  const filePath = path.join(CONTENT_DIR, journeyId, fileName)
  try {
    return loadYaml(fs.readFileSync(filePath, 'utf8'))
  } catch (err) {
    console.warn(
      "Journey '%s' page '%s' could not read %s",
      journeyId,
      pageId,
      filePath,
      err
    )
    throw err
  }
}

module.exports = { readCannedYaml }
