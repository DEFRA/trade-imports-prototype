const fs = require('fs')
const path = require('path')
const nunjucks = require('nunjucks')
const {
  snapshotFiltersOver
} = require('../app/lib/snapshot-journeys/snapshot-data')
const {
  notificationStatusOf
} = require('../app/lib/converted-heroku/notification-mode')

const VIEWS_DIR = path.join(__dirname, '..', 'app', 'views')
const GOVUK_DIST = path.join(
  path.dirname(require.resolve('govuk-frontend/package.json')),
  'dist'
)
const MOJ_FRONTEND_DIR = path.dirname(
  require.resolve('@ministryofjustice/frontend/package.json')
)
const KIT_VIEWS_DIR = path.join(
  path.dirname(require.resolve('govuk-prototype-kit/package.json')),
  'lib',
  'nunjucks'
)

const KIT_LAYOUT_GLOBALS = {
  pluginVersionSatisfies: () => true,
  govukFrontend: { assetPath: '/assets' },
  GOVUKPrototypeKit: { isDevelopment: false },
  pluginConfig: { stylesheets: [], scripts: [] }
}

function addGovukMacros(environment, govukMacros) {
  for (const [globalName, component] of Object.entries(govukMacros)) {
    environment
      .getTemplate(`govuk/components/${component}/macro.njk`)
      .getExported((error, exported) => {
        if (error) {
          throw error
        }
        environment.addGlobal(globalName, exported[globalName])
      })
  }
}

function writeStubLayout(layoutDir) {
  fs.mkdirSync(path.join(layoutDir, 'layouts'), { recursive: true })
  fs.writeFileSync(
    path.join(layoutDir, 'layouts', 'main.html'),
    '{% block pageTitle %}{% endblock %}{% block main %}{% endblock %}{% block content %}{% endblock %}'
  )
}

/**
 * A Nunjucks environment over app/views and the GOV.UK Frontend templates.
 * `govukMacros` maps each global macro name to its component folder, such as
 * `{ govukBackLink: 'back-link' }`.
 *
 * `layoutDir` is the folder a stub layout is written into and searched first,
 * and is required without `withRealLayout`; with it, the folder is not
 * written to or searched, and may be left out.
 *
 * The notificationStatusOf filter is always registered.
 *
 * `snapshotsDir` registers, in both modes, the filters a snapshot journey's
 * pages read their data through, over the records in that folder.
 *
 * `withRealLayout` renders app/views/layouts/main.html with the prototype
 * kit's own layouts and globals, in place of the stub layout; without it, the
 * stub layout is used.
 */
function viewEngine({
  layoutDir,
  govukMacros = {},
  snapshotsDir,
  withRealLayout = false
}) {
  if (!withRealLayout) {
    writeStubLayout(layoutDir)
  }
  const searchPaths = withRealLayout
    ? [VIEWS_DIR, KIT_VIEWS_DIR, GOVUK_DIST, MOJ_FRONTEND_DIR]
    : [layoutDir, VIEWS_DIR, GOVUK_DIST, MOJ_FRONTEND_DIR]
  const environment = new nunjucks.Environment(
    new nunjucks.FileSystemLoader(searchPaths),
    { autoescape: true }
  )
  if (withRealLayout) {
    Object.entries(KIT_LAYOUT_GLOBALS).forEach(([name, value]) =>
      environment.addGlobal(name, value)
    )
  }
  environment.addFilter('notificationStatusOf', notificationStatusOf)
  if (snapshotsDir) {
    Object.entries(snapshotFiltersOver(snapshotsDir)).forEach(
      ([name, filter]) => environment.addFilter(name, filter)
    )
  }
  addGovukMacros(environment, govukMacros)
  return environment
}

/**
 * The text a rendered element shows, with each run of white space read as
 * one space and none at either end.
 *
 * @param {object} element a cheerio selection
 * @returns {string}
 */
const shownText = (element) => element.text().replace(/\s+/g, ' ').trim()

module.exports = { shownText, viewEngine }
