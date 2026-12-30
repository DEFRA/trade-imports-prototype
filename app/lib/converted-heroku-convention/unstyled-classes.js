const fs = require('node:fs')
const path = require('node:path')
const sass = require('sass')
const { convertedCodeFiles } = require('./breaches')

const REPO_ROOT = path.join(__dirname, '..', '..', '..')

const TEST_HOOKS = {
  'app-address-book-table__row':
    'tests/e2e/helpers/address-book.js finds an address book row by it',
  'app-notification-dashboard-notification-card__heading':
    'includes.test.js reads the notification card caption under it',
  'app-notification-status--amend':
    'includes.test.js tells the amend status apart by it',
  'app-review-notification-page__section-error':
    'review-partials.test.js reads a review section’s error by it',
  'app-transporter-page__selected':
    'the transporter specs read the chosen transporter by it'
}

const STATE_HOOKS = {
  'app-search__selected--visible':
    'commodity-search.js toggles it beside the hidden attribute, which shows and hides the panel; Heroku styled it nowhere',
  'app-transit-countries-page__summary--empty':
    'transit-country-search.js toggles it beside the hidden attribute, which shows and hides the summary; Heroku styled it nowhere'
}

const appClassesIn = (text) =>
  new Set(text.match(/(?<![\w-])app-[a-z0-9_-]+/g) ?? [])

const filesUnder = (dir, extension) =>
  fs.existsSync(dir)
    ? fs
        .readdirSync(dir, { withFileTypes: true, recursive: true })
        .filter((entry) => entry.isFile() && entry.name.endsWith(extension))
        .map((entry) => path.join(entry.parentPath, entry.name))
    : []

const convertedStyledClassesOf = (repoRoot) => {
  const stylesheet = 'app/assets/sass/converted-heroku.scss'
  return appClassesIn(
    sass.compile(path.join(repoRoot, stylesheet), {
      loadPaths: [repoRoot],
      logger: sass.Logger.silent
    }).css
  )
}

const sheetClassesOf = (repoRoot) =>
  appClassesIn(
    filesUnder(path.join(repoRoot, 'app/assets/sass'), '.scss')
      .map((file) => fs.readFileSync(file, 'utf8'))
      .join('\n')
  )

const scriptsOf = (repoRoot) =>
  filesUnder(path.join(repoRoot, 'app/assets/javascripts'), '.js').map(
    (file) => ({ file, text: fs.readFileSync(file, 'utf8') })
  )

const withoutDataModules = (text) => text.replaceAll(/data-module="[^"]*"/g, '')

const selectorClassesIn = (text) =>
  [...text.matchAll(/\.(app-[a-z0-9_-]+)/g)].map(([, className]) => className)

const addedClassesIn = (text) => {
  const markup = withoutDataModules(text)
  const classListLiterals = [
    ...markup.matchAll(
      /(['"`])\s*(app-[a-z0-9_-]+(?:\s+app-[a-z0-9_-]+)*)\s*(?:\1|\$\{)/g
    )
  ].map(([, , classList]) => classList)
  const renderedClassAttributes = [...markup.matchAll(/class="([^"]*)"/g)].map(
    ([, classList]) => classList
  )
  return appClassesIn(
    [...classListLiterals, ...renderedClassAttributes].join(' ')
  )
}

const isStyledBy = (className, styled) => {
  if (styled.has(className)) {
    return true
  }
  const prefixes = className.endsWith('-')
    ? [className]
    : [`${className}__`, `${className}--`]
  return [...styled].some((styledClass) =>
    prefixes.some((prefix) => styledClass.startsWith(prefix))
  )
}

const isAccountedFor = (className, { styled, scriptSelectors }) =>
  isStyledBy(className, styled) ||
  scriptSelectors.has(className) ||
  className in TEST_HOOKS ||
  className in STATE_HOOKS

const unstyledIn = (file, classNames, accounting, repoRoot) =>
  [...classNames]
    .filter((className) => !isAccountedFor(className, accounting))
    .map((className) => ({ file: path.relative(repoRoot, file), className }))

const unstyledTemplateClasses = (repoRoot, accounting) => {
  const templateExtensions = ['.html', '.njk']
  return convertedCodeFiles(repoRoot)
    .filter((file) => templateExtensions.includes(path.extname(file)))
    .flatMap((file) =>
      unstyledIn(
        file,
        appClassesIn(withoutDataModules(fs.readFileSync(file, 'utf8'))),
        accounting,
        repoRoot
      )
    )
}

const unstyledScriptClasses = (repoRoot, scripts, accounting) =>
  scripts.flatMap(({ file, text }) =>
    unstyledIn(file, addedClassesIn(text), accounting, repoRoot)
  )

/**
 * Every `app-` class a page uses that no stylesheet styles: each class a
 * converted Heroku template uses, and each class a client script puts on the
 * page through a string of class names (as `classList.add` and `toggle`
 * take) or a rendered `class` attribute.
 *
 * A class is accounted for when the compiled `converted-heroku.scss` or a
 * stylesheet under `app/assets/sass` names it or a class it is the block or
 * the interpolated start of, when a client script looks it up through a
 * selector, or when it is a named hook. A `data-module` value is not a
 * class.
 *
 * @returns {Array<{ file: string, className: string }>} the repo-relative
 * template or script and the class
 */
function unstyledClasses({ repoRoot = REPO_ROOT } = {}) {
  const scripts = scriptsOf(repoRoot)
  const accounting = {
    styled: new Set([
      ...convertedStyledClassesOf(repoRoot),
      ...sheetClassesOf(repoRoot)
    ]),
    scriptSelectors: new Set(
      scripts.flatMap(({ text }) => selectorClassesIn(text))
    )
  }
  return [
    ...unstyledTemplateClasses(repoRoot, accounting),
    ...unstyledScriptClasses(repoRoot, scripts, accounting)
  ]
}

module.exports = { STATE_HOOKS, TEST_HOOKS, unstyledClasses }
