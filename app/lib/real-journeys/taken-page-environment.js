const fs = require('fs')
const path = require('path')
const nunjucks = require('nunjucks')

const VIEWS_DIR = path.join(__dirname, '..', '..', 'views')
const BODY_ONLY_LAYOUT_DIR = path.join(VIEWS_DIR, 'real-journeys', 'taken')

const componentNames = (root, prefix) => {
  const dir = path.join(root, prefix, 'components')
  return fs.existsSync(dir)
    ? fs
        .readdirSync(dir, { withFileTypes: true })
        .filter((entry) => entry.isDirectory())
        .map((entry) => entry.name)
    : []
}

const addMacroGlobals = ({ environment, root, prefix }) => {
  for (const component of componentNames(root, prefix)) {
    const template = `${prefix}/components/${component}/macro.njk`
    if (!fs.existsSync(path.join(root, template))) {
      continue
    }
    environment.getTemplate(template).getExported((error, exported) => {
      if (error) {
        console.warn(`Taken page macros: could not load ${template}`, error)
        return
      }
      for (const [name, macro] of Object.entries(exported)) {
        environment.addGlobal(name, macro)
      }
    })
  }
}

const environments = new Map()

/**
 * The Nunjucks environment taken and new pages render in. Its macros are the
 * real frontend's own govuk-frontend and MoJ frontend at the overlay's pin,
 * and its layout is body-only, so the real page supplies every bit of chrome.
 * Templates are found in the overlays folder first, then the prototype's
 * views, then the macros.
 */
const takenPageEnvironment = ({ overlay, overlaysDir }) => {
  const key = `${overlay.checkoutDir}::${overlaysDir}`
  if (!environments.has(key)) {
    const govukRoot = path.join(
      overlay.checkoutDir,
      'node_modules',
      'govuk-frontend',
      'dist'
    )
    const mojRoot = path.join(
      overlay.checkoutDir,
      'node_modules',
      '@ministryofjustice',
      'frontend'
    )
    const environment = new nunjucks.Environment(
      [
        new nunjucks.FileSystemLoader(overlaysDir, {
          noCache: true,
          watch: false
        }),
        new nunjucks.FileSystemLoader([
          BODY_ONLY_LAYOUT_DIR,
          VIEWS_DIR,
          govukRoot,
          mojRoot
        ])
      ],
      { autoescape: true }
    )
    addMacroGlobals({ environment, root: govukRoot, prefix: 'govuk' })
    addMacroGlobals({ environment, root: mojRoot, prefix: 'moj' })
    environments.set(key, environment)
  }
  return environments.get(key)
}

module.exports = { takenPageEnvironment }
