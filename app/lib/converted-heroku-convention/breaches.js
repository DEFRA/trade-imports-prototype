const fs = require('node:fs')
const path = require('node:path')
const yaml = require('js-yaml')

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

const requiresTheLift = (text) =>
  importedPathsOf(text).some((imported) =>
    imported.split('/').includes('heroku')
  )

const referencesLiftedTemplate = (text) => /["']heroku\//.test(text)

const linksLiftedAsset = (text) =>
  /(?<![-\w])heroku\.css/.test(text) || /javascripts\/heroku\//.test(text)

const readsSnapshotDataDirectly = (text) =>
  importedPathsOf(text).some((imported) =>
    ['snapshot-data', 'snapshot-record'].includes(basenameOf(imported))
  ) ||
  /\bsnapshotList\b/.test(text) ||
  /\bsnapshots\//.test(text) ||
  /app\/data\/(?!converted-heroku\/|postcode-addresses\/)[\w-]+\//.test(text)

const BREACHES = [
  { name: 'requires the lift', found: requiresTheLift },
  { name: 'references a lifted template', found: referencesLiftedTemplate },
  { name: 'links a lifted asset', found: linksLiftedAsset },
  {
    name: 'reads snapshot data other than through the reader',
    found: readsSnapshotDataDirectly,
    exemptFile: READER_MODULE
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
        yaml.load(fs.readFileSync(journeyFile, 'utf8'))?.layout ===
          CONVERTED_LAYOUT
      )
    })
}

const scannedFilesOf = (repoRoot) =>
  [
    ...convertedJourneyIds(repoRoot).flatMap((id) => [
      path.join(repoRoot, 'app/lib', id),
      path.join(repoRoot, 'app/views', id)
    ]),
    ...SHARED_FOLDERS.map((folder) => path.join(repoRoot, folder))
  ]
    .flatMap(filesUnder)
    .concat(SHARED_FILES.map((file) => path.join(repoRoot, file)))
    .filter((file) => fs.existsSync(file))

/**
 * Every way the code of a converted Heroku journey, and the shared pieces
 * converted journeys use, reaches into the lift or reads snapshot data other
 * than through the reader. A converted journey is one whose `journey.yaml`
 * sets the converted layout. Test files are scanned like any other file.
 *
 * @returns {Array<{ file: string, breach: string }>} the repo-relative file
 * and the name of the breach
 */
function conventionBreaches({ repoRoot = REPO_ROOT } = {}) {
  return scannedFilesOf(repoRoot).flatMap((absoluteFile) => {
    const file = path.relative(repoRoot, absoluteFile)
    const text = fs.readFileSync(absoluteFile, 'utf8')
    return BREACHES.filter(
      (breach) => breach.exemptFile !== file && breach.found(text)
    ).map((breach) => ({ file, breach: breach.name }))
  })
}

module.exports = { conventionBreaches }
