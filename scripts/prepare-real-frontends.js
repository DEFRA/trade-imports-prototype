const { prepareOverlays } = require('../app/lib/real-journeys/launcher')
const { readRegistry } = require('../app/lib/real-journeys/registry')

prepareOverlays({ registry: readRegistry() })
  .then((refused) => {
    if (refused.length > 0) {
      refused.forEach(({ error }) => console.error(error))
      process.exit(1)
    }
  })
  .catch((error) => {
    console.error('The real frontends could not be prepared', error)
    process.exit(1)
  })
