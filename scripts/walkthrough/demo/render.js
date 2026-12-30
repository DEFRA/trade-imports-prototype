const fs = require('fs')
const path = require('path')
const nunjucks = require('nunjucks')

const STYLESHEET_NAME = 'govuk-frontend.min.css'
const ASSETS_FOLDER = 'assets'

const govukDistPath = (name) =>
  path.join(
    path.dirname(
      require.resolve('govuk-frontend/dist/govuk/govuk-frontend.min.css')
    ),
    name
  )

const copyGovukStylesheetWithItsAssets = (siteDir) => {
  const stylesheet = fs.readFileSync(govukDistPath(STYLESHEET_NAME), 'utf8')
  fs.writeFileSync(
    path.join(siteDir, STYLESHEET_NAME),
    stylesheet.replaceAll('url(/assets/', `url(${ASSETS_FOLDER}/`)
  )
  for (const folder of ['fonts', 'images']) {
    fs.cpSync(
      govukDistPath(path.join('assets', folder)),
      path.join(siteDir, ASSETS_FOLDER, folder),
      { recursive: true }
    )
  }
}

const renderDemoPage = ({ model, siteDir }) => {
  const environment = new nunjucks.Environment(
    new nunjucks.FileSystemLoader(__dirname),
    { autoescape: true }
  )
  fs.mkdirSync(siteDir, { recursive: true })
  copyGovukStylesheetWithItsAssets(siteDir)
  const file = path.join(siteDir, 'index.html')
  fs.writeFileSync(
    file,
    environment.render('template.njk', {
      ...model,
      stylesheet: STYLESHEET_NAME
    })
  )
  return file
}

module.exports = { renderDemoPage }
