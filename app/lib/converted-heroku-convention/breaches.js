const fs = require('node:fs')
const path = require('node:path')
const { loadYaml } = require('../journey-engine/yaml')
const { loadableJourneys } = require('../journey-engine/loader')

const REPO_ROOT = path.join(__dirname, '..', '..', '..')
const CONVERTED_LAYOUT = 'converted-heroku'
const SHARED_FOLDERS = [
  'app/lib/converted-heroku',
  'app/views/includes/converted-heroku'
]
const SHARED_FILES = ['app/views/includes/converted-heroku-header.html']
const READER_MODULE = 'app/lib/converted-heroku/real-data.js'

const importedPathsOf = (text) =>
  [
    ...text.matchAll(
      /require\(\s*['"]([^'"]+)['"]|^\s*import\b[^'"\n]*?['"]([^'"]+)['"]/gm
    )
  ].map(([, required, imported]) => required ?? imported)

const basenameOf = (imported) => path.posix.basename(imported, '.js')

const readsSnapshotDataDirectly = (text) =>
  importedPathsOf(text).some((imported) =>
    ['snapshot-data', 'snapshot-record'].includes(basenameOf(imported))
  ) ||
  /\bsnapshotList\b/.test(text) ||
  /\bsnapshots\//.test(text) ||
  /app\/data\/(?!converted-heroku\/|postcode-addresses\/)[\w-]+\//.test(text)

const targetsOfRules = (rules) =>
  typeof rules === 'string' ? [rules] : (rules ?? []).map(({ goto }) => goto)

const targetsOfPage = (page) => [
  ...(page.links ?? []).map((link) =>
    typeof link === 'string' ? link : link.goto
  ),
  ...targetsOfRules(page.next),
  ...targetsOfRules(page.back),
  page.guard?.redirect
]

const targetsOfHeader = (header) => [
  ...(header?.menu?.links ?? []).map(({ href }) => href),
  ...(header?.account ?? []).map(({ href }) => href)
]

const isServedBy = (target, basePath) =>
  target === basePath ||
  target.startsWith(`${basePath}/`) ||
  target.startsWith(`${basePath}?`)

const linksAddressNoJourneyServes = (text, { servedBasePaths }) => {
  const journey = loadYaml(text) ?? {}
  return [
    ...(journey.pages ?? []).flatMap(targetsOfPage),
    ...targetsOfHeader(journey.header)
  ].some(
    (target) =>
      typeof target === 'string' &&
      target.startsWith('/') &&
      !servedBasePaths.some((basePath) => isServedBy(target, basePath))
  )
}

const CODE = 'code'
const JOURNEY_FILE = 'journey file'

const BREACHES = [
  {
    name: 'reads snapshot data other than through the reader',
    scans: CODE,
    found: readsSnapshotDataDirectly,
    exemptFile: READER_MODULE
  },
  {
    name: 'links an address no content journey serves',
    scans: JOURNEY_FILE,
    found: linksAddressNoJourneyServes
  }
]

const filesUnder = (dir) => {
  if (!fs.existsSync(dir)) {
    return []
  }
  return fs
    .readdirSync(dir, { withFileTypes: true })
    .flatMap((entry) =>
      entry.isDirectory()
        ? filesUnder(path.join(dir, entry.name))
        : [path.join(dir, entry.name)]
    )
}

const convertedJourneyIds = (repoRoot) => {
  const contentDir = path.join(repoRoot, 'content')
  return fs
    .readdirSync(contentDir, { withFileTypes: true })
    .filter((entry) => entry.isDirectory())
    .map((entry) => entry.name)
    .filter((id) => {
      const journeyFile = path.join(contentDir, id, 'journey.yaml')
      return (
        fs.existsSync(journeyFile) &&
        loadYaml(fs.readFileSync(journeyFile, 'utf8'))?.layout ===
          CONVERTED_LAYOUT
      )
    })
}

/**
 * The absolute path of every file of code a converted Heroku journey owns
 * (under `app/lib/<journey>` and `app/views/<journey>`), with the shared
 * converted code, the shared includes and the layout header.
 *
 * @param {string} repoRoot the repo folder to look in
 * @returns {string[]} the absolute paths of the files that exist
 */
function convertedCodeFiles(repoRoot) {
  return [
    ...convertedJourneyIds(repoRoot).flatMap((id) => [
      path.join(repoRoot, 'app/lib', id),
      path.join(repoRoot, 'app/views', id)
    ]),
    ...SHARED_FOLDERS.map((folder) => path.join(repoRoot, folder))
  ]
    .flatMap(filesUnder)
    .concat(SHARED_FILES.map((file) => path.join(repoRoot, file)))
    .filter((absoluteFile) => fs.existsSync(absoluteFile))
}

const scannedFilesOf = (repoRoot) => {
  const journeyFiles = convertedJourneyIds(repoRoot).map((id) =>
    path.join(repoRoot, 'content', id, 'journey.yaml')
  )
  return [
    ...convertedCodeFiles(repoRoot).map((absoluteFile) => ({
      absoluteFile,
      kind: CODE
    })),
    ...journeyFiles.map((absoluteFile) => ({
      absoluteFile,
      kind: JOURNEY_FILE
    }))
  ].filter(({ absoluteFile }) => fs.existsSync(absoluteFile))
}

/**
 * Every place a converted Heroku journey, or a shared piece converted journeys
 * use, reads snapshot data other than through the reader (its code, views and
 * shared includes), and every converted journey whose `journey.yaml` links, goes to or
 * redirects to an address no content journey serves under its base path. A
 * converted journey is one whose `journey.yaml` sets the converted layout.
 * Test files are scanned like any other file.
 *
 * @returns {Array<{ file: string, breach: string }>} the repo-relative file
 * and the name of the breach
 */
function conventionBreaches({ repoRoot = REPO_ROOT } = {}) {
  const servedBasePaths = loadableJourneys(path.join(repoRoot, 'content')).map(
    ({ basePath }) => basePath
  )
  return scannedFilesOf(repoRoot).flatMap(({ absoluteFile, kind }) => {
    const file = path.relative(repoRoot, absoluteFile)
    const text = fs.readFileSync(absoluteFile, 'utf8')
    return BREACHES.filter(
      (breach) =>
        breach.scans === kind &&
        breach.exemptFile !== file &&
        breach.found(text, { servedBasePaths })
    ).map((breach) => ({ file, breach: breach.name }))
  })
}

module.exports = { CONVERTED_LAYOUT, conventionBreaches, convertedCodeFiles }
