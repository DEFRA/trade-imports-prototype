const fs = require('fs')
const path = require('path')
const nunjucks = require('nunjucks')

const VIEWS_DIR = path.join(__dirname, '..', 'app', 'views')
const GOVUK_DIST = path.join(
  path.dirname(require.resolve('govuk-frontend/package.json')),
  'dist'
)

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

/**
 * A Nunjucks environment over app/views, a stub layout written into
 * `layoutDir` and the GOV.UK Frontend templates. `govukMacros` maps each
 * global macro name to its component folder, such as
 * `{ govukBackLink: 'back-link' }`.
 */
function viewEngine({ layoutDir, govukMacros = {} }) {
  fs.mkdirSync(path.join(layoutDir, 'layouts'), { recursive: true })
  fs.writeFileSync(
    path.join(layoutDir, 'layouts', 'main.html'),
    '{% block pageTitle %}{% endblock %}{% block main %}{% endblock %}{% block content %}{% endblock %}'
  )
  const environment = new nunjucks.Environment(
    new nunjucks.FileSystemLoader([layoutDir, VIEWS_DIR, GOVUK_DIST]),
    { autoescape: true }
  )
  addGovukMacros(environment, govukMacros)
  return environment
}

module.exports = { viewEngine }
