const fs = require('fs')
const path = require('path')
const nunjucks = require('nunjucks')

const STYLESHEET_NAME = 'govuk-frontend.min.css'

const copyGovukStylesheet = (siteDir) =>
  fs.copyFileSync(
    require.resolve('govuk-frontend/dist/govuk/govuk-frontend.min.css'),
    path.join(siteDir, STYLESHEET_NAME)
  )

const renderDemoPage = ({ model, siteDir }) => {
  const environment = new nunjucks.Environment(
    new nunjucks.FileSystemLoader(__dirname),
    { autoescape: true }
  )
  fs.mkdirSync(siteDir, { recursive: true })
  copyGovukStylesheet(siteDir)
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
