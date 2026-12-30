const fs = require('node:fs')
const path = require('node:path')
const sass = require('sass')
const { convertedCodeFiles } = require('./breaches')

const REPO_ROOT = path.join(__dirname, '..', '..', '..')
const STYLESHEET = 'app/assets/sass/converted-heroku.scss'
const SCRIPTS_DIR = 'app/assets/javascripts'
const TEMPLATE_EXTENSIONS = ['.html', '.njk']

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

const APP_CLASS = /(?<![\w-])app-[a-z0-9_-]+/g

const appClassesIn = (text) => new Set(text.match(APP_CLASS) ?? [])

const styledClassesOf = (repoRoot) =>
  appClassesIn(
    sass.compile(path.join(repoRoot, STYLESHEET), {
      loadPaths: [repoRoot],
      logger: sass.Logger.silent
    }).css
  )

const scriptFilesUnder = (dir) =>
  fs.existsSync(dir)
    ? fs
        .readdirSync(dir, { withFileTypes: true, recursive: true })
        .filter((entry) => entry.isFile() && entry.name.endsWith('.js'))
        .map((entry) => path.join(entry.parentPath, entry.name))
    : []

const scriptHooksOf = (repoRoot) =>
  appClassesIn(
    scriptFilesUnder(path.join(repoRoot, SCRIPTS_DIR))
      .map((file) => fs.readFileSync(file, 'utf8'))
      .join('\n')
  )

const templateClassesIn = (text) =>
  appClassesIn(text.replaceAll(/data-module="[^"]*"/g, ''))

const isAccountedFor = (className, { styled, scriptHooks }) => {
  if (
    styled.has(className) ||
    scriptHooks.has(className) ||
    className in TEST_HOOKS
  ) {
    return true
  }
  const prefixes = className.endsWith('-')
    ? [className]
    : [`${className}__`, `${className}--`]
  return [...styled].some((styledClass) =>
    prefixes.some((prefix) => styledClass.startsWith(prefix))
  )
}

/**
 * Every `app-` class a converted Heroku template uses that the converted
 * stylesheet styles nowhere. A class is accounted for when a selector in the
 * compiled `converted-heroku.scss` names it or a class it is the block or the
 * interpolated start of, when a client script names it, or when it is a named
 * test hook. A `data-module` value is not a class.
 *
 * @returns {Array<{ file: string, className: string }>} the repo-relative
 * template and the class
 */
function unstyledClasses({ repoRoot = REPO_ROOT } = {}) {
  const accounting = {
    styled: styledClassesOf(repoRoot),
    scriptHooks: scriptHooksOf(repoRoot)
  }
  return convertedCodeFiles(repoRoot)
    .filter((file) => TEMPLATE_EXTENSIONS.includes(path.extname(file)))
    .flatMap((absoluteFile) =>
      [...templateClassesIn(fs.readFileSync(absoluteFile, 'utf8'))]
        .filter((className) => !isAccountedFor(className, accounting))
        .map((className) => ({
          file: path.relative(repoRoot, absoluteFile),
          className
        }))
    )
}

module.exports = { TEST_HOOKS, unstyledClasses }
