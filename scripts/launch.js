const path = require('path')
const { launch } = require('../app/lib/real-journeys/launcher')
const { readRegistry } = require('../app/lib/real-journeys/registry')
const { OVERLAYS_DIR } = require('../app/lib/real-journeys/manifest')
const { prepareHerokuPostcodeData } = require('../app/lib/heroku/postcode-data')
const herokuRecord = require('../heroku.json')

const args = process.argv.slice(2)
const kitOnly = args.includes('--kit-only')
const overlaysOptionAt = args.indexOf('--overlays')
const overlaysDir =
  overlaysOptionAt === -1
    ? OVERLAYS_DIR
    : path.resolve(args[overlaysOptionAt + 1])
const [kitCommand] = args.filter(
  (argument, index) =>
    !argument.startsWith('--') &&
    (overlaysOptionAt === -1 || index !== overlaysOptionAt + 1)
)

const prepareHerokuData = () =>
  kitOnly
    ? Promise.resolve()
    : prepareHerokuPostcodeData({ record: herokuRecord }).catch((error) =>
        console.warn(
          "The prototype starts without Heroku's postcode files, so Heroku's postcode lookup shows its error",
          error
        )
      )

prepareHerokuData()
  .then(() =>
    launch({
      kitOnly,
      registry: readRegistry(),
      overlaysDir,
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
  )
  .then((exitCode) => process.exit(exitCode))
  .catch((error) => {
    console.error('The prototype could not start', error)
    process.exit(1)
  })
