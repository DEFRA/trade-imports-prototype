const { readRegistry } = require('../app/lib/real-journeys/registry')
const { movePin } = require('./sync-real-data/pin-move')

const [setId] = process.argv.slice(2)

if (!setId) {
  console.error('Usage: npm run overlay:new -- <set>')
  process.exit(1)
}

movePin({ registry: readRegistry(), setId }).then((exitCode) =>
  process.exit(exitCode)
)
