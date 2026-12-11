const path = require('path')
const { launch } = require('../app/lib/real-journeys/launcher')
const { readRegistry } = require('../app/lib/real-journeys/registry')

const args = process.argv.slice(2)
const kitOnly = args.includes('--kit-only')
const [kitCommand] = args.filter((argument) => !argument.startsWith('--'))

launch({
  kitOnly,
  registry: readRegistry(),
  kit: {
    command: process.execPath,
    args: [
      path.join(
        __dirname,
        '..',
        'node_modules',
        'govuk-prototype-kit',
        'bin',
        'cli'
      ),
      kitCommand
    ],
    env: {}
  }
})
  .then((exitCode) => process.exit(exitCode))
  .catch((error) => {
    console.error('The prototype could not start', error)
    process.exit(1)
  })
