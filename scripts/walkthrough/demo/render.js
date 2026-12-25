const fs = require('fs')
const path = require('path')
const nunjucks = require('nunjucks')

const renderDemoPage = ({ model, siteDir }) => {
  const environment = new nunjucks.Environment(
    new nunjucks.FileSystemLoader(__dirname),
    { autoescape: true }
  )
  fs.mkdirSync(siteDir, { recursive: true })
  const file = path.join(siteDir, 'index.html')
  fs.writeFileSync(file, environment.render('template.njk', model))
  return file
}

module.exports = { renderDemoPage }
