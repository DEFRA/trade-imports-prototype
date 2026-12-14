const {
  POSTCODE_FOLDER_IN_HEROKU,
  FETCHED_FOLDER
} = require('../../app/lib/heroku/postcode-data')

const LIFTED_LIB = 'app/lib/heroku/lifted'

const SOURCE_MAP = [
  {
    from: 'app/routes.js',
    to: 'app/routes/heroku.js',
    kind: 'routes'
  },
  {
    from: 'app/lib',
    to: LIFTED_LIB,
    kind: 'script',
    only: /\.js$/,
    shallow: true
  },
  {
    from: 'app/data',
    to: `${LIFTED_LIB}/data`,
    kind: 'script',
    leave: [POSTCODE_FOLDER_IN_HEROKU, 'app/data/session-data-defaults.js']
  },
  {
    from: 'app/utils',
    to: `${LIFTED_LIB}/utils`,
    kind: 'script'
  },
  {
    from: 'app/views',
    to: 'app/views/heroku',
    kind: 'view',
    leave: ['app/views/intro/routes.js']
  },
  {
    from: 'app/assets/javascripts',
    to: 'app/assets/javascripts/heroku',
    kind: 'asset'
  },
  {
    from: 'app/assets/sass/application.scss',
    to: 'app/assets/sass/heroku.scss',
    kind: 'sass'
  },
  {
    from: 'app/assets/images',
    to: 'app/assets/images',
    kind: 'asset'
  },
  {
    from: 'app/assets/data',
    to: 'app/assets/data',
    kind: 'asset'
  }
]

const NOT_LIFTED = [
  {
    path: '.claude/',
    reason:
      "Heroku's editor launch settings. The prototype has its own .claude/ with its own hooks and settings."
  },
  {
    path: '.github/',
    reason:
      "Builds Heroku's journey demo. The prototype's own workflows run its checks, and the demo is not lifted."
  },
  {
    path: '.gitattributes',
    reason: "Heroku's repository settings. The prototype's own stand."
  },
  {
    path: '.gitignore',
    reason: "Heroku's repository settings. The prototype's own stand."
  },
  {
    path: 'LICENCE.txt',
    reason:
      "Heroku's licence. The README's Credits names Heroku and its licence, and LICENSES/ holds the prototype's own."
  },
  {
    path: 'journey-demo/',
    reason: "Heroku's journey videos and demo are not part of the lift."
  },
  {
    path: 'scripts/',
    reason:
      "Heroku's data builds. The postcode files come from Heroku's committed output, fetched at the recorded commit."
  },
  {
    path: 'dash_design_release_2_1.png',
    reason: 'A stray screenshot that no page uses.'
  },
  {
    path: 'dash_testing.png',
    reason: 'A stray screenshot that no page uses.'
  },
  {
    path: 'dash_testing2.png',
    reason: 'A stray screenshot that no page uses.'
  },
  {
    path: 'package.json',
    reason:
      "The prototype's own dependencies. Heroku's runtime packages (@ministryofjustice/frontend, accessible-autocomplete and moment) are added to them directly."
  },
  {
    path: 'package-lock.json',
    reason:
      "The prototype's own lockfile, updated in place rather than replaced."
  },
  {
    path: 'app/views/intro/routes.js',
    reason: 'Dead code: the Kit never loads a route file from a views folder.'
  },
  {
    path: 'app/filters.js',
    reason: "The Kit's empty default."
  },
  {
    path: 'app/data/session-data-defaults.js',
    reason: 'Empty. The prototype has its own session data defaults.'
  },
  {
    path: 'app/config.json',
    reason:
      "Its service name and service URL are in heroku.json. The prototype's config holds the prototype's own settings."
  },
  {
    path: `${POSTCODE_FOLDER_IN_HEROKU}/`,
    reason:
      '122 MB of postcode files. They are fetched at the recorded commit (npm run heroku-data:prepare) and never committed.'
  }
]

const isUnder = (file, folder) =>
  file === folder || file.startsWith(`${folder}/`)

const destinationsOf = () => [...new Set(SOURCE_MAP.map((row) => row.to))]

module.exports = {
  SOURCE_MAP,
  NOT_LIFTED,
  LIFTED_LIB,
  FETCHED_FOLDER,
  isUnder,
  destinationsOf
}
