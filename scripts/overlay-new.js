const { readRegistry } = require('../app/lib/real-journeys/registry')
const {
  runOverlayCommand
} = require('../app/lib/real-journeys/overlay-command')

const [setId] = process.argv.slice(2)

if (!setId) {
  console.error('Usage: npm run overlay:new -- <set>')
  process.exit(1)
}

try {
  runOverlayCommand({ registry: readRegistry(), setId })
} catch (error) {
  console.error(`Could not write the overlay for ${setId}`, error)
  process.exit(1)
}
