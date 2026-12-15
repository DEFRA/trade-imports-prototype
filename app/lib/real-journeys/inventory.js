const { execFileSync } = require('child_process')
const fs = require('fs')
const path = require('path')

const READER = path.join(__dirname, 'read-navigation.mjs')

const readNavigation = ({ nodeBin, flowFile, outFile }) => {
  try {
    execFileSync(nodeBin, [READER, flowFile, outFile], { stdio: 'pipe' })
  } catch (error) {
    throw new Error(
      `Could not read the navigation from ${flowFile}: ${error.stderr}`,
      { cause: error }
    )
  }
  return JSON.parse(fs.readFileSync(outFile, 'utf8'))
}

module.exports = { readNavigation }
