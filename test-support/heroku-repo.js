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
  'app/data/countries.js': `const memberStates = ['France']

const territories = [{ name: 'Martinique', parent: 'France' }]

const crownDependencies = [{ name: 'Jersey', parent: 'United Kingdom' }]

function formatTerritoryLabel (name, parent) {
  return \`\${name} (\${parent})\`
}

const options = [
  ...memberStates.map((name) => ({ label: name, value: name, parent: null }))
].sort((left, right) => left.label.localeCompare(right.label))

module.exports = options
module.exports.memberStates = memberStates
module.exports.territories = territories
module.exports.crownDependencies = crownDependencies
`,
  'app/data/transporters.js': 'module.exports = [{ id: "heroku-haulier" }]\n',
  'app/data/consignment-addresses.js':
    'module.exports = [{ id: "heroku-farm" }]\n',
  'app/data/uk-airports.js':
    "module.exports = [{ name: 'Heathrow', code: 'LHR' }]\n",
  'app/data/commodities.js': `const generatedCommodities = [{ id: 'cattle' }]

function withCuratedFields (commodity) {
  return { ...commodity, identifiers: [] }
}

module.exports = generatedCommodities.map(withCuratedFields).sort((a, b) =>
  a.id.localeCompare(b.id)
)
`,
  'app/data/commodities-germinal-products.js': `const generatedCommodities = [{ id: 'semen' }]

function germinalCommodity (entry) {
  return { isGerminalProduct: true, ...entry }
}

module.exports = generatedCommodities.map(germinalCommodity).sort((a, b) =>
  a.id.localeCompare(b.id)
)
`,
  'app/data/address-book.js': `const consignmentAddresses = require('./consignment-addresses')

const prototypeTemplates = [
  { name: 'Acorn Farm', type: 'importer' },
  { name: 'Liverpool Branch', type: 'branch-address' }
]

const mixedTypeAddresses = [
  { id: 'mixed', types: ['consignee', 'importer'] }
]

const baseAddresses = [
  ...consignmentAddresses,
  ...mixedTypeAddresses.map((address, index) =>
    mapAddress(address, address.types[0], null, index, address.types)
  ),
  ...prototypeTemplates
]

function createFilledAddress (type, duplicateIndex) {
  return prototypeTemplates.find((item) => item.type === type)
}

function ensureCategoryCount (categoryId, minimumCount) {
  return createFilledAddress(categoryId, minimumCount)
}

ensureCategoryCount('origin-and-consignor', 16)
ensureCategoryCount('branch', 3)

module.exports = { addresses: baseAddresses }
`,
  'app/data/dashboard-notification-snapshots.js': `const consignmentAddresses = require('./consignment-addresses')
const transporters = require('./transporters')

function findConsignmentAddress (id) {
  return consignmentAddresses.find((address) => address.id === id)
}

function buildBaseSnapshot () {
  const placeOfOrigin = findConsignmentAddress('green-valley-livestock-farm')
  const consignor = findConsignmentAddress('nordic-livestock-export')
  const consignee = findConsignmentAddress('northern-livestock-imports-consignee')
  const importer = findConsignmentAddress('northern-livestock-imports-importer')
  const destination = findConsignmentAddress('riverside-holding-facility')
  const transporter = transporters.find((entry) => entry.id === 'aberdeen-livestock')

  return { portOfEntry: 'Liverpool - SOLV', placeOfOrigin, consignor, consignee, importer, destination, transporter }
}

function buildCattleSnapshot () {
  const placeOfOrigin = findConsignmentAddress('green-valley-livestock-farm')
  const consignor = findConsignmentAddress('nordic-livestock-export')
  const consignee = findConsignmentAddress('northern-livestock-imports-consignee')
  const importer = findConsignmentAddress('northern-livestock-imports-importer')
  const destination = findConsignmentAddress('riverside-holding-facility')
  const transporter = transporters.find((entry) => entry.id === 'aberdeen-livestock')

  return { portOfEntry: 'London Heathrow', placeOfOrigin, consignor, consignee, importer, destination, transporter }
}

module.exports = { buildBaseSnapshot, buildCattleSnapshot }
`,
  'app/data/dashboard-templates.js': `module.exports = [
  { species: ['horse-equus-caballus'] },
  { species: ['chicken-gallus-domesticus'] }
]
`,
  'app/data/address-book-lookup-addresses.js': 'module.exports = []\n',
  'app/data/place-of-origin-addresses.js':
    "module.exports = require('./consignment-addresses')\n",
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
  'app/assets/sass/application.scss':
    '// Experimental "address types added as you use them": the step colour,\n// in red\n.step { color: red; }\n',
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
