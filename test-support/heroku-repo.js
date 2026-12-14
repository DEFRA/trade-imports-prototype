const { git, initRepo, commitFiles } = require('./git-repo')

const POSTCODE_FILE = 'app/data/generated/postcode-addresses/AB1.json'

const HEROKU_FILES = {
  '.claude/launch.json': '{}',
  '.github/workflows/journey-demo.yml': 'name: demo\n',
  '.gitattributes': '* text=auto\n',
  '.gitignore': 'node_modules\n',
  'LICENCE.txt': 'licence\n',
  'journey-demo/readme.md': 'demo\n',
  'scripts/build.js': 'build\n',
  'dash_testing.png': 'png',
  'package.json': '{}',
  'package-lock.json': '{}',
  'app/config.json': JSON.stringify({
    serviceName: 'Fixture service',
    serviceUrl: '/index'
  }),
  'app/filters.js': 'filters\n',
  'app/routes.js': `const govukPrototypeKit = require('govuk-prototype-kit')
const router = govukPrototypeKit.requests.setupRouter()
const countries = require('./data/countries')
const { looksUp } = require('./utils/lookup')
const { mountDesignRelease1BuiltVersion } = require('./lib/design-release-1-built-version')
const ENTRY_TYPES = {}
const ENTRY_TYPE_COOKIE = 'entry-type'
const ENTRY_HIDE_NOTICE_COOKIE = 'hide-notice'
const ENTRY_SERVICE_UPDATES_COOKIE = 'updates'
const ENTRY_HIDDEN_SERVICE_UPDATES_COOKIE = 'hidden-updates'
const ENTRY_SERVICE_UPDATES = []
function readCookie () {}
function applyEntryType () {}
function getEntryChooseNoticeLocals () {}
function getHiddenEntryServiceUpdateIds () {}
function paginateEntryServiceUpdates () {}

router.get('*', (req, res, next) => next())
router.post('*', (req, res, next) => next())
router.get('/index', (req, res) => res.render('index', { countries, looksUp }))
router.get('/note', (req, res) => res.app.render('partials/note', {}, () => {}))

mountDesignRelease1BuiltVersion(govukPrototypeKit, router)
`,
  'app/lib/version-mount.js': `const path = require('path')
const viewsRoot = path.join(__dirname, '..', 'views')
function mountVersion (req, res) {
    const originalEnd = res.end
    return originalEnd
}
module.exports = { viewsRoot }
`,
  'app/lib/design-release-1-built-version.js': `const DESIGN_RELEASE_1_BUILT_BASE = '/design-release-1-built'
createVersionMount({
  basePath: DESIGN_RELEASE_1_BUILT_BASE,
  viewFolder: 'design-release-1-built'
})
`,
  'app/data/countries.js': 'module.exports = []\n',
  'app/data/session-data-defaults.js': 'module.exports = {}\n',
  [POSTCODE_FILE]: '{"AB1 1AA":[]}',
  'app/utils/lookup.js': 'module.exports = { looksUp: true }\n',
  'app/views/index.html': `{% extends "layouts/main.html" %}
{{ govukTaskList({ items: [{ title: { text: "Design release 1" }, href: "/design-release-1-built/start" }] }) }}
`,
  'app/views/layouts/main.html': `{% extends "govuk-prototype-kit/layouts/govuk-branded.njk" %}
{% from "govuk/components/button/macro.njk" import govukButton %}
{% block header %}{% endblock %}
`,
  'app/views/intro/_base.html': `{% extends "govuk-prototype-kit/layouts/govuk-branded.njk" %}
<link rel="stylesheet" href="https://cdn.jsdelivr.net/npm/accessible-autocomplete@2.0.4/dist/accessible-autocomplete.min.css">
`,
  'app/views/intro/routes.js': 'dead\n',
  'app/views/partials/note.html': '<p>note</p>\n',
  'app/views/page.html': `{% extends "layouts/main.html" %}
{% include "partials/note.html" %}
`,
  'app/assets/javascripts/application.js': "import './search.js'\n",
  'app/assets/javascripts/search.js': 'export {}\n',
  'app/assets/sass/application.scss': '.step { color: red; }\n',
  'app/assets/images/dashboard/icon.svg': '<svg/>',
  'app/assets/data/common-names-live.json': '[]'
}

const initHerokuRepo = () => {
  const repoDir = initRepo()
  git(repoDir, ['config', 'uploadpack.allowAnySHA1InWant', 'true'])
  const head = commitFiles(repoDir, HEROKU_FILES, 'heroku')
  return { repoDir, head }
}

module.exports = { initHerokuRepo, POSTCODE_FILE, HEROKU_FILES }
